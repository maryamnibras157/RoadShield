"""ReportLab PDF generator for official MoRTH highway blackspot references (2016–2018)."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timezone
from io import BytesIO
from typing import Any
from xml.sax.saxutils import escape

from reportlab.graphics.charts.barcharts import HorizontalBarChart
from reportlab.graphics.shapes import Drawing
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import (
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.schemas.blackspots import BlackspotItem, BlackspotSummaryResponse

NAVY = colors.HexColor("#0F1F33")
BLUE = colors.HexColor("#1D4E89")
ORANGE = colors.HexColor("#C25E00")
RED = colors.HexColor("#B42318")
SLATE_BG = colors.HexColor("#F4F6F8")
BORDER = colors.HexColor("#D7DEE6")
MUTED = colors.HexColor("#4F6278")


def _esc(value: object) -> str:
    return escape(str(value))


def _fmt_int(value: int | None) -> str:
    if value is None:
        return "N/A"
    return f"{int(value):,}"


def _short(text: str, limit: int = 38) -> str:
    return text if len(text) <= limit else text[: limit - 1] + "..."


def _styled_table(
    rows: list[list[Any]],
    col_widths: list[float],
    *,
    right_align_cols: list[int] | None = None,
    font_size: float = 6.6,
) -> Table:
    tbl = Table(rows, colWidths=col_widths, repeatRows=1)
    commands: list[Any] = [
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), font_size),
        ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
        ("FONTSIZE", (0, 1), (-1, -1), font_size),
        ("TEXTCOLOR", (0, 1), (-1, -1), NAVY),
        ("GRID", (0, 0), (-1, -1), 0.35, BORDER),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SLATE_BG]),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 3.5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 3.5),
        ("TOPPADDING", (0, 0), (-1, -1), 2.8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2.8),
    ]
    for col_idx in right_align_cols or []:
        commands.append(("ALIGN", (col_idx, 0), (col_idx, -1), "RIGHT"))
    tbl.setStyle(TableStyle(commands))
    return tbl


def _state_bar_chart(
    labels: list[str],
    values: list[float],
    *,
    width: float = 680,
    height: float = 195,
) -> Drawing:
    drawing = Drawing(width, height)
    rev_labels = list(reversed([_short(x, 22) for x in labels]))
    rev_values = list(reversed(values))

    chart = HorizontalBarChart()
    chart.x = 128
    chart.y = 20
    chart.width = width - 150
    chart.height = height - 30
    chart.data = [rev_values]
    chart.bars[0].fillColor = RED
    chart.bars[0].strokeColor = RED
    chart.categoryAxis.categoryNames = rev_labels
    chart.categoryAxis.labels.fontSize = 7.2
    chart.categoryAxis.labels.fillColor = NAVY
    chart.valueAxis.valueMin = 0
    chart.valueAxis.labels.fontSize = 7.2
    chart.valueAxis.labels.fillColor = MUTED
    chart.strokeColor = BORDER
    drawing.add(chart)
    return drawing


def build_blackspots_pdf(
    *,
    summary: BlackspotSummaryResponse,
    items: list[BlackspotItem],
    filter_description: str | None = None,
) -> bytes:
    """Render a landscape A4 PDF report strictly from official_blackspots records."""
    buffer = BytesIO()
    page_size = landscape(A4)
    source = summary.source
    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    doc = SimpleDocTemplate(
        buffer,
        pagesize=page_size,
        leftMargin=1.3 * cm,
        rightMargin=1.3 * cm,
        topMargin=1.3 * cm,
        bottomMargin=1.3 * cm,
        title="RoadShield Official MoRTH Highway Blackspots Report (2016–2018)",
        author="RoadShield Platform",
    )

    styles = getSampleStyleSheet()
    brand_style = ParagraphStyle(
        "BSBrand",
        fontName="Helvetica-Bold",
        fontSize=9,
        textColor=ORANGE,
        spaceAfter=3,
    )
    title_style = ParagraphStyle(
        "BSTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=18,
        leading=22,
        textColor=NAVY,
        spaceAfter=3,
    )
    subtitle_style = ParagraphStyle(
        "BSSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.2,
        textColor=MUTED,
        spaceAfter=9,
    )
    h2_style = ParagraphStyle(
        "BSH2",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=11.5,
        leading=15,
        textColor=BLUE,
        spaceBefore=10,
        spaceAfter=4,
    )
    body_style = ParagraphStyle(
        "BSBody",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.4,
        leading=11.8,
        textColor=NAVY,
        spaceAfter=3.5,
    )
    note_style = ParagraphStyle(
        "BSNote",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=7.4,
        leading=10,
        textColor=MUTED,
        spaceAfter=3,
    )

    # Aggregate state-wise distribution strictly from the passed official_blackspots items
    state_buckets: dict[str, dict[str, int]] = defaultdict(
        lambda: {"records": 0, "accidents": 0, "fatalities": 0, "acc_mm": 0, "fat_mm": 0}
    )
    total_acc_filtered = 0
    total_fat_filtered = 0
    acc_mm_filtered = 0
    fat_mm_filtered = 0
    fmt_notes_filtered = 0
    chainage_cnt = 0
    loc_cnt = 0

    for rec in items:
        b = state_buckets[rec.state]
        b["records"] += 1
        if rec.accidents_total_reported is not None:
            b["accidents"] += rec.accidents_total_reported
            total_acc_filtered += rec.accidents_total_reported
        if rec.fatalities_total_reported is not None:
            b["fatalities"] += rec.fatalities_total_reported
            total_fat_filtered += rec.fatalities_total_reported
        if rec.has_accident_sum_mismatch:
            b["acc_mm"] += 1
            acc_mm_filtered += 1
        if rec.has_fatality_sum_mismatch:
            b["fat_mm"] += 1
            fat_mm_filtered += 1
        if rec.has_chainage_format_note:
            fmt_notes_filtered += 1
        if rec.geographic_precision == "chainage":
            chainage_cnt += 1
        else:
            loc_cnt += 1

    story: list[Any] = []

    # 1. Header & Attribution
    story.append(Paragraph("ROADSHIELD &mdash; OFFICIAL BLACKSPOT REFERENCE REPORT", brand_style))
    story.append(
        Paragraph(
            "Official MoRTH Highway Blackspots Report (2016&ndash;2018)",
            title_style,
        )
    )
    story.append(
        Paragraph(
            f"Generated on {generated_at} &nbsp;|&nbsp; Source: {_esc(source.source_agency)} &nbsp;|&nbsp; "
            f"Assessment Period: {summary.assessment_period}",
            subtitle_style,
        )
    )

    meta_rows = [
        ["Dataset Name", _esc(source.name)],
        ["Original Publication Title", _esc(source.original_title or "Not recorded")],
        ["Publishing Agency", _esc(source.source_agency)],
        ["Publication Year / Period", f"{source.publication_year or 'N/A'} (assessment window: {summary.assessment_period})"],
        ["Official Source URL", _esc(source.source_url or "Not recorded in database")],
        ["SHA-256 Checksum", _esc(source.sha256_checksum or "Not recorded")],
        ["Applied Filters", _esc(filter_description or "None (full verified dataset — all 273 records)")],
    ]
    meta_tbl = Table(meta_rows, colWidths=[5.4 * cm, 21.7 * cm])
    meta_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), SLATE_BG),
                ("TEXTCOLOR", (0, 0), (-1, -1), NAVY),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 7.8),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                ("PADDING", (0, 0), (-1, -1), 4.2),
            ]
        )
    )
    story.append(meta_tbl)
    story.append(Spacer(1, 6))

    story.append(
        Paragraph(
            "<b>Dataset Scope Disclaimer:</b> This report covers the official MoRTH historical "
            "highway blackspot reference dataset (2016&ndash;2018) ONLY. It is <b>not</b> individual "
            "accident records, is <b>not</b> combined with 2021&ndash;2024 State/UT annual statistics, "
            "and contains <b>no latitude, longitude, or PostGIS map coordinates</b>.",
            note_style,
        )
    )

    # 2. Dataset Overview KPIs
    story.append(Paragraph("1. Dataset Overview &amp; Quality Summary", h2_style))
    kpi_rows = [
        [
            "Blackspot Records",
            "States Represented",
            "Reported Accidents",
            "Reported Fatalities",
            "Acc. Mismatches",
            "Fat. Mismatches",
            "Chainage Fmt Notes",
            "Precision Split",
        ],
        [
            _fmt_int(len(items)),
            _fmt_int(len(state_buckets)),
            _fmt_int(total_acc_filtered),
            _fmt_int(total_fat_filtered),
            _fmt_int(acc_mm_filtered),
            _fmt_int(fat_mm_filtered),
            _fmt_int(fmt_notes_filtered),
            f"{chainage_cnt} ch. / {loc_cnt} loc.",
        ],
    ]
    kpi_tbl = Table(kpi_rows, colWidths=[3.38 * cm] * 8)
    kpi_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), BLUE),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 7.2),
                ("BACKGROUND", (0, 1), (-1, 1), SLATE_BG),
                ("TEXTCOLOR", (0, 1), (-1, 1), NAVY),
                ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 1), (-1, 1), 9.0),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                ("TOPPADDING", (0, 0), (-1, -1), 4.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5.0),
            ]
        )
    )
    story.append(kpi_tbl)
    if filter_description:
        story.append(
            Paragraph(
                f"Full dataset context (unfiltered): {_fmt_int(summary.total_records)} records across "
                f"{summary.distinct_canonical_states} States/UTs, {_fmt_int(summary.total_reported_accidents)} "
                f"reported accidents, and {_fmt_int(summary.total_reported_fatalities)} reported fatalities.",
                note_style,
            )
        )

    # 3. State-wise Record Distribution
    story.append(Paragraph("2. State-wise Blackspot Record &amp; Fatality Distribution (2016&ndash;2018)", h2_style))
    sorted_states = sorted(
        state_buckets.items(),
        key=lambda kv: (-kv[1]["fatalities"], -kv[1]["accidents"], kv[0]),
    )
    if sorted_states:
        top_chart = sorted_states[:12]
        story.append(
            _state_bar_chart(
                [name for name, _ in top_chart],
                [float(stats["fatalities"]) for _, stats in top_chart],
            )
        )
        story.append(
            Paragraph(
                "Chart shows total reported fatalities (2016–2018) across the top States/UTs in the exported subset.",
                note_style,
            )
        )

    st_rows: list[list[Any]] = [
        ["State / UT", "Records", "Reported Accidents", "Reported Fatalities", "Acc. Mismatches", "Fat. Mismatches"]
    ]
    for st_name, vals in sorted_states:
        st_rows.append(
            [
                _esc(st_name),
                _fmt_int(vals["records"]),
                _fmt_int(vals["accidents"]),
                _fmt_int(vals["fatalities"]),
                _fmt_int(vals["acc_mm"]),
                _fmt_int(vals["fat_mm"]),
            ]
        )
    story.append(
        _styled_table(
            st_rows,
            [9.1 * cm, 3.0 * cm, 4.0 * cm, 4.0 * cm, 3.5 * cm, 3.5 * cm],
            right_align_cols=[1, 2, 3, 4, 5],
            font_size=7.0,
        )
    )

    # Page break before full detailed records table
    story.append(PageBreak())
    story.append(Paragraph(f"3. Detailed Official Blackspot Records ({len(items)} rows)", h2_style))
    story.append(
        Paragraph(
            "Chainage limits are reproduced verbatim as published in RA2019_A52.csv. Missing values appear as N/A "
            "(never zero). Flags: AM = Accident Sum Mismatch, FM = Fatality Sum Mismatch, CF = Non-plain-numeric "
            "chainage format note (includes valid conventional notations such as 114+750 and 508/8).",
            note_style,
        )
    )

    detail_rows: list[list[Any]] = [
        [
            "Row",
            "State",
            "District",
            "Highway",
            "Location",
            "Chainage Start",
            "Chainage End",
            "Acc. Total",
            "Fat. Total",
            "Precision",
            "Flags",
        ]
    ]
    for rec in items:
        flags: list[str] = []
        if rec.has_accident_sum_mismatch:
            flags.append("AM")
        if rec.has_fatality_sum_mismatch:
            flags.append("FM")
        if rec.has_chainage_format_note:
            flags.append("CF")
        detail_rows.append(
            [
                str(rec.source_row_number),
                _esc(_short(rec.state, 18)),
                _esc(_short(rec.district_traffic_unit, 16)),
                _esc(_short(rec.road_number_normalized or rec.road_number_raw, 12)),
                _esc(_short(rec.location_name, 34)),
                _esc(_short(rec.chainage_start_raw or "N/A", 16)),
                _esc(_short(rec.chainage_end_raw or "N/A", 16)),
                _fmt_int(rec.accidents_total_reported),
                _fmt_int(rec.fatalities_total_reported),
                rec.geographic_precision,
                ",".join(flags) if flags else "—",
            ]
        )

    story.append(
        _styled_table(
            detail_rows,
            [
                0.9 * cm,
                2.5 * cm,
                2.5 * cm,
                1.8 * cm,
                5.7 * cm,
                2.4 * cm,
                2.4 * cm,
                1.7 * cm,
                1.7 * cm,
                2.2 * cm,
                1.6 * cm,
            ],
            right_align_cols=[0, 7, 8],
            font_size=5.8,
        )
    )

    # 4. Precision Notes, Limitations & Disclaimers
    story.append(Spacer(1, 10))
    story.append(Paragraph("4. Geographic Precision Notes, Limitations &amp; Disclaimer", h2_style))
    for text_line in [
        "Official Historical Reference Only: These records represent MoRTH's published top-ten highway blackspots for 2016–2018. They are NOT individual accident records and are NOT combined with RoadShield's 2021–2024 State/UT annual statistics.",
        "No GPS Coordinates: Neither latitude nor longitude exists in the source file. No PostGIS geometry or map markers are generated from textual descriptions or chainages.",
        "Chainage Format Note (CF): Flags non-plain-numeric strings only. Conventional Indian highway formats (e.g., 114+750, 82+400, 508/8) are valid notations preserved verbatim — not errors.",
        "Reported Totals Preserved: Where 2016 + 2017 + 2018 differs from the reported total (9 accident rows and 8 fatality rows in the full dataset), the official reported total is kept verbatim and flagged (AM / FM).",
        "Upstream Spreadsheet Artifacts: Published Madhya Pradesh entries (rows 155–164) retain date-coerced chainage strings (e.g., '02-May') verbatim as received from MoRTH.",
        summary.unreported_states_note,
        "Licensing Note: OGD portal header references GODL India; resource JSON field_data_licence was null at inspection time. Confirm exact source-page license terms prior to redistribution.",
    ]:
        story.append(Paragraph(f"&bull; {_esc(text_line)}", body_style))

    def _draw_footer(canvas, doc_obj):
        canvas.saveState()
        canvas.setFont("Helvetica", 7.0)
        canvas.setFillColor(MUTED)
        canvas.drawString(
            doc_obj.leftMargin,
            0.75 * cm,
            f"RoadShield — Official MoRTH Blackspots (2016–2018)  |  Generated {generated_at}",
        )
        canvas.drawRightString(
            page_size[0] - doc_obj.rightMargin,
            0.75 * cm,
            f"Page {doc_obj.page}",
        )
        canvas.restoreState()

    doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)
    return buffer.getvalue()
