"""Pydantic schemas for government catalog, CSV upload validation, and persistence."""

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel

DataGranularity = Literal["incident", "district", "state"]


class OfficialCatalogEntry(BaseModel):
    key: str
    source_name: str
    original_title: str
    source_agency: str
    source_url: str
    publication_year: str
    geographic_coverage: str
    data_granularity: str
    available_fields: list[str]
    format_notes: str
    data_limitations: str
    import_status: Literal["reference_only"]


class DatasetSourceItem(BaseModel):
    id: str
    name: str
    original_title: str | None = None
    source_agency: str
    source_url: str | None = None
    source_resource_id: str | None = None
    source_filename: str | None = None
    sha256_checksum: str | None = None
    source_updated_at: datetime | None = None
    region_scope: str
    data_granularity: str
    publication_year: int | None = None
    available_fields: list[str]
    imported_at: datetime | None = None
    notes: str | None = None
    is_verified: bool
    record_rows: int
    total_accidents: int
    state_stat_rows: int = 0
    state_ut_stat_rows: int = 0
    national_total_stat_rows: int = 0
    official_blackspot_rows: int = 0
    casualty_stat_rows: int = 0
    road_category_stat_rows: int = 0
    urban_rural_stat_rows: int = 0
    storage_table: Literal[
        "accident_records",
        "state_annual_statistics",
        "official_blackspots",
        "state_annual_casualties",
        "state_annual_road_category_stats",
        "state_urban_rural_statistics",
        "both",
        "none",
    ] = "none"


class ValidationIssue(BaseModel):
    row: int
    column: str
    message: str


class CsvPreviewResponse(BaseModel):
    filename: str
    file_size_bytes: int
    file_valid: bool
    total_rows: int
    valid_row_count: int
    invalid_row_count: int
    duplicate_row_count: int
    geographic_warnings: int
    detected_columns: list[str]
    missing_required_columns: list[str]
    missing_values: dict[str, int]
    preview_rows: list[dict[str, Any]]
    errors: list[ValidationIssue]
    warnings: list[ValidationIssue]
    ready_to_import: bool


class CsvImportSummaryResponse(BaseModel):
    dataset_id: str
    dataset_name: str
    data_granularity: DataGranularity
    rows_total: int
    rows_imported: int
    rows_skipped_invalid: int
    rows_skipped_duplicate: int
    exact_coordinate_rows: int
    district_or_state_rows: int
    imported_at: datetime
    message: str
