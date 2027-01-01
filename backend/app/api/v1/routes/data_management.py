"""Data Management routes: official government catalog, CSV preview/import, and dataset CRUD."""

from datetime import datetime, timezone
import json
import uuid

from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from geoalchemy2.elements import WKTElement
from sqlalchemy import case, func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.errors import AppError, NotFoundError, ServiceUnavailableError
from app.db.models.accident import AccidentRecord, DatasetSource
from app.db.models.blackspot import OfficialBlackspot
from app.db.models.state_morth_companions import (
    StateAnnualCasualty,
    StateAnnualRoadCategoryStat,
    StateUrbanRuralStatistic,
)
from app.db.models.state_stats import StateAnnualStatistic
from app.db.models.user import User
from app.schemas.data_management import (
    CsvImportSummaryResponse,
    CsvPreviewResponse,
    DataGranularity,
    DatasetSourceItem,
    OfficialCatalogEntry,
)
from app.services.csv_importer import validate_and_parse_csv

router = APIRouter(prefix="/data", tags=["Data Management"])

# Curated, verified public government source references (no fake data embedded)
OFFICIAL_CATALOG: list[OfficialCatalogEntry] = [
    OfficialCatalogEntry(
        key="morth",
        source_name="MoRTH (TRW)",
        original_title="Road Accidents in India (Annual Report)",
        source_agency="Ministry of Road Transport and Highways, Government of India",
        source_url="https://morth.nic.in/#/documents/reports/details/Road%20Accidents%20in%20India",
        publication_year="Annual series (latest available edition on portal)",
        geographic_coverage="India (National, State/UT, NH/SH breakdowns)",
        data_granularity="State / UT & National annual aggregates",
        available_fields=[
            "state",
            "year",
            "total_accidents",
            "fatalities",
            "injuries",
            "road_classification",
            "violation_categories",
            "safety_gear_compliance",
        ],
        format_notes="Published primarily as PDF reports by the Transport Research Wing (TRW).",
        data_limitations=(
            "Does not provide publicly downloadable incident-level GPS coordinates or "
            "timestamped individual crash rows; requires manual tabular extraction into CSV "
            "with data_granularity='state'."
        ),
        import_status="reference_only",
    ),
    OfficialCatalogEntry(
        key="ncrb",
        source_name="NCRB",
        original_title="Accidental Deaths and Suicides in India (ADSI)",
        source_agency="National Crime Records Bureau, Ministry of Home Affairs",
        source_url="https://ncrb.gov.in",
        publication_year="Annual series (Publications / Annual Reports section)",
        geographic_coverage="India (State/UT and selected major cities)",
        data_granularity="State / UT & City annual aggregates",
        available_fields=[
            "state",
            "year",
            "traffic_accidents",
            "fatalities",
            "injuries",
            "cause_classification",
            "place_of_occurrence",
        ],
        format_notes="Published as annual statistical tables and PDF reports.",
        data_limitations=(
            "Aggregated administrative counts only; does not include street-level GPS "
            "coordinates or individual incident timestamps. Cannot be mixed with MoRTH totals "
            "due to differing reporting definitions."
        ),
        import_status="reference_only",
    ),
    OfficialCatalogEntry(
        key="data_gov_in",
        source_name="data.gov.in",
        original_title="Open Government Data — Road Accidents (State- and Year-wise)",
        source_agency="Open Government Data (OGD) Platform India",
        source_url="https://data.gov.in",
        publication_year="Varies by uploaded MoRTH resource",
        geographic_coverage="India (State-wise and occasional district extracts)",
        data_granularity="State or District annual aggregates",
        available_fields=[
            "year",
            "state",
            "district (select files)",
            "total_accidents",
            "fatalities",
            "injuries",
        ],
        format_notes="CSV/XLSX/API resources hosted intermittently as portal catalogs update.",
        data_limitations=(
            "Individual resource availability fluctuates; most downloads provide annual "
            "aggregates rather than precise incident coordinates or contributing factor logs."
        ),
        import_status="reference_only",
    ),
    OfficialCatalogEntry(
        key="tn_transport",
        source_name="Tamil Nadu Transport Dept / iRAD",
        original_title="Tamil Nadu Transport Portal (administrative) & RADMS / iRAD",
        source_agency="Transport Department & Tamil Nadu Police (RADMS / iRAD / e-DAR)",
        source_url="https://tnsta.gov.in",
        publication_year="Ongoing administrative & enforcement records",
        geographic_coverage="Tamil Nadu",
        data_granularity="Administrative portal; incident-level logs restricted internally",
        available_fields=[
            "district",
            "severity",
            "fatalities",
            "injuries",
            "highway_category (in official briefings)",
        ],
        format_notes="tnsta.gov.in provides citizen transport services; RADMS/iRAD are internal systems.",
        data_limitations=(
            "Raw GPS-tagged incident logs from Tamil Nadu RADMS / national iRAD (e-DAR) "
            "require authorized agency access and are not publicly downloadable as an open CSV."
        ),
        import_status="reference_only",
    ),
]


@router.get(
    "/catalog",
    response_model=list[OfficialCatalogEntry],
    summary="List documented official government road accident data sources",
)
def list_official_catalog(_: User = Depends(get_current_user)) -> list[OfficialCatalogEntry]:
    return OFFICIAL_CATALOG


@router.get(
    "/sources",
    response_model=list[DatasetSourceItem],
    summary="List permanently stored dataset sources in PostgreSQL",
)
def list_imported_sources(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DatasetSourceItem]:
    try:
        sources = db.execute(
            select(DatasetSource).order_by(DatasetSource.created_at.desc())
        ).scalars().all()

        # Count accident_records and state_annual_statistics separately to prevent
        # Cartesian double-counting if a source ever references both tables.
        accident_counts = {
            ds_id: (int(row_cnt or 0), int(acc_sum or 0))
            for ds_id, row_cnt, acc_sum in db.execute(
                select(
                    AccidentRecord.dataset_id,
                    func.count(AccidentRecord.id),
                    func.coalesce(func.sum(AccidentRecord.record_count), 0),
                ).group_by(AccidentRecord.dataset_id)
            ).all()
        }

        state_stat_counts = {
            ds_id: (int(total_rows or 0), int(state_ut_rows or 0), int(nat_rows or 0))
            for ds_id, total_rows, state_ut_rows, nat_rows in db.execute(
                select(
                    StateAnnualStatistic.dataset_id,
                    func.count(StateAnnualStatistic.id),
                    func.count(
                        case((StateAnnualStatistic.is_national_total.is_(False), 1))
                    ),
                    func.count(
                        case((StateAnnualStatistic.is_national_total.is_(True), 1))
                    ),
                ).group_by(StateAnnualStatistic.dataset_id)
            ).all()
        }

        blackspot_counts = {
            ds_id: int(bs_rows or 0)
            for ds_id, bs_rows in db.execute(
                select(
                    OfficialBlackspot.dataset_id,
                    func.count(OfficialBlackspot.id),
                ).group_by(OfficialBlackspot.dataset_id)
            ).all()
        }

        # Count each independent FK on state_annual_casualties separately (zero joins)
        casualty_counts: dict[uuid.UUID, int] = {}
        for fk_col in (
            StateAnnualCasualty.killed_dataset_id,
            StateAnnualCasualty.injured_dataset_id,
            StateAnnualCasualty.severity_dataset_id,
        ):
            for ds_id, cnt in db.execute(
                select(fk_col, func.count(StateAnnualCasualty.id))
                .where(fk_col.is_not(None))
                .group_by(fk_col)
            ).all():
                casualty_counts[ds_id] = casualty_counts.get(ds_id, 0) + int(cnt or 0)

        road_category_counts = {
            ds_id: int(rc_rows or 0)
            for ds_id, rc_rows in db.execute(
                select(
                    StateAnnualRoadCategoryStat.dataset_id,
                    func.count(StateAnnualRoadCategoryStat.id),
                ).group_by(StateAnnualRoadCategoryStat.dataset_id)
            ).all()
        }

        urban_rural_counts = {
            ds_id: int(ur_rows or 0)
            for ds_id, ur_rows in db.execute(
                select(
                    StateUrbanRuralStatistic.dataset_id,
                    func.count(StateUrbanRuralStatistic.id),
                ).group_by(StateUrbanRuralStatistic.dataset_id)
            ).all()
        }
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Start PostgreSQL / PostGIS to view imported datasets."
        ) from exc

    items: list[DatasetSourceItem] = []
    for source in sources:
        rec_rows, total_acc = accident_counts.get(source.id, (0, 0))
        st_rows, st_ut_rows, nat_rows = state_stat_counts.get(source.id, (0, 0, 0))
        bs_rows = blackspot_counts.get(source.id, 0)
        cas_rows = casualty_counts.get(source.id, 0)
        rc_rows = road_category_counts.get(source.id, 0)
        ur_rows = urban_rural_counts.get(source.id, 0)

        populated = [
            tbl
            for tbl, count in (
                ("accident_records", rec_rows),
                ("state_annual_statistics", st_rows),
                ("official_blackspots", bs_rows),
                ("state_annual_casualties", cas_rows),
                ("state_annual_road_category_stats", rc_rows),
                ("state_urban_rural_statistics", ur_rows),
            )
            if count > 0
        ]
        if len(populated) > 1:
            storage_table = "both"
        elif len(populated) == 1:
            storage_table = populated[0]
        else:
            storage_table = "none"

        fields: list[str] = []
        if source.available_fields:
            try:
                parsed = json.loads(source.available_fields)
                if isinstance(parsed, list):
                    fields = [str(f) for f in parsed]
            except json.JSONDecodeError:
                fields = []
        items.append(
            DatasetSourceItem(
                id=str(source.id),
                name=source.name,
                original_title=source.original_title,
                source_agency=source.source_agency,
                source_url=source.source_url,
                source_resource_id=source.source_resource_id,
                source_filename=source.source_filename,
                sha256_checksum=source.sha256_checksum,
                source_updated_at=source.source_updated_at,
                region_scope=source.region_scope,
                data_granularity=source.data_granularity,
                publication_year=source.publication_year,
                available_fields=fields,
                imported_at=source.imported_at,
                notes=source.notes,
                is_verified=source.is_verified,
                record_rows=rec_rows,
                total_accidents=total_acc,
                state_stat_rows=st_rows,
                state_ut_stat_rows=st_ut_rows,
                national_total_stat_rows=nat_rows,
                official_blackspot_rows=bs_rows,
                casualty_stat_rows=cas_rows,
                road_category_stat_rows=rc_rows,
                urban_rural_stat_rows=ur_rows,
                storage_table=storage_table,
            )
        )
    return items


@router.post(
    "/upload/preview",
    response_model=CsvPreviewResponse,
    summary="Validate and preview a CSV dataset before importing into PostgreSQL",
)
async def preview_csv_upload(
    file: UploadFile = File(...),
    data_granularity: DataGranularity = Form("district"),
    _: User = Depends(get_current_user),
) -> CsvPreviewResponse:
    raw_bytes = await file.read()
    filename = file.filename or "dataset.csv"
    parsed = validate_and_parse_csv(raw_bytes, filename, data_granularity=data_granularity)

    preview_rows: list[dict] = []
    for rec in parsed.valid_records[:10]:
        serializable = dict(rec)
        if serializable.get("occurred_at") is not None:
            serializable["occurred_at"] = serializable["occurred_at"].isoformat()
        preview_rows.append(serializable)

    return CsvPreviewResponse(
        filename=filename,
        file_size_bytes=len(raw_bytes),
        file_valid=parsed.file_valid,
        total_rows=parsed.total_rows,
        valid_row_count=len(parsed.valid_records),
        invalid_row_count=parsed.invalid_row_count,
        duplicate_row_count=parsed.duplicate_row_count,
        geographic_warnings=parsed.geographic_warnings,
        detected_columns=parsed.detected_columns,
        missing_required_columns=parsed.missing_required_columns,
        missing_values=parsed.missing_values,
        preview_rows=preview_rows,
        errors=parsed.errors,
        warnings=parsed.warnings,
        ready_to_import=parsed.file_valid and len(parsed.valid_records) > 0,
    )


@router.post(
    "/upload/commit",
    response_model=CsvImportSummaryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Validate and permanently store a CSV dataset in PostgreSQL",
)
async def commit_csv_upload(
    file: UploadFile = File(...),
    name: str = Form(..., min_length=2, max_length=200),
    original_title: str = Form("", max_length=255),
    source_agency: str = Form(..., min_length=2, max_length=200),
    source_url: str = Form(""),
    region_scope: str = Form(..., min_length=2, max_length=120),
    data_granularity: DataGranularity = Form("district"),
    publication_year: int | None = Form(None),
    data_limitations: str = Form(""),
    is_verified: bool = Form(True),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CsvImportSummaryResponse:
    raw_bytes = await file.read()
    filename = file.filename or "dataset.csv"
    parsed = validate_and_parse_csv(raw_bytes, filename, data_granularity=data_granularity)

    if not parsed.file_valid or len(parsed.valid_records) == 0:
        raise AppError(
            "CSV validation failed or contained no valid rows to import.",
            code="invalid_csv_upload",
            status_code=status.HTTP_400_BAD_REQUEST,
            details=[issue.model_dump() for issue in parsed.errors[:20]],
        )

    now = datetime.now(timezone.utc)
    dataset = DatasetSource(
        name=name.strip(),
        original_title=original_title.strip() or None,
        source_agency=source_agency.strip(),
        source_url=source_url.strip() or None,
        region_scope=region_scope.strip(),
        data_granularity=data_granularity,
        publication_year=publication_year,
        available_fields=json.dumps(parsed.detected_columns),
        imported_at=now,
        notes=data_limitations.strip() or None,
        is_verified=is_verified,
    )

    exact_rows = 0
    non_exact_rows = 0
    record_objects: list[AccidentRecord] = []
    for rec in parsed.valid_records:
        geom_value = None
        if rec["geometry_precision"] == "exact" and rec["latitude"] is not None and rec["longitude"] is not None:
            exact_rows += 1
            geom_value = WKTElement(f"POINT({rec['longitude']} {rec['latitude']})", srid=4326)
        else:
            non_exact_rows += 1
        record_objects.append(AccidentRecord(dataset=dataset, geom=geom_value, **rec))

    try:
        db.add(dataset)
        db.add_all(record_objects)
        db.commit()
        db.refresh(dataset)
    except SQLAlchemyError as exc:
        db.rollback()
        raise ServiceUnavailableError(
            "Database is unreachable. Start PostgreSQL / PostGIS to persist imported datasets."
        ) from exc

    return CsvImportSummaryResponse(
        dataset_id=str(dataset.id),
        dataset_name=dataset.name,
        data_granularity=data_granularity,
        rows_total=parsed.total_rows,
        rows_imported=len(record_objects),
        rows_skipped_invalid=parsed.invalid_row_count,
        rows_skipped_duplicate=parsed.duplicate_row_count,
        exact_coordinate_rows=exact_rows,
        district_or_state_rows=non_exact_rows,
        imported_at=now,
        message=(
            f"Successfully persisted {len(record_objects):,} record(s) into PostgreSQL."
        ),
    )


@router.delete(
    "/sources/{dataset_id}",
    status_code=status.HTTP_200_OK,
    summary="Delete an imported dataset and its associated records",
)
def delete_dataset_source(
    dataset_id: str,
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    try:
        parsed_id = uuid.UUID(dataset_id)
    except ValueError as exc:
        raise AppError("Invalid dataset identifier.", status_code=400) from exc

    try:
        source = db.get(DatasetSource, parsed_id)
        if source is None:
            raise NotFoundError("Dataset source not found.")
        db.delete(source)
        db.commit()
    except NotFoundError:
        raise
    except SQLAlchemyError as exc:
        db.rollback()
        raise ServiceUnavailableError(
            "Database is unreachable. Start PostgreSQL / PostGIS to remove datasets."
        ) from exc

    return {"message": "Dataset source and its linked records were removed."}
