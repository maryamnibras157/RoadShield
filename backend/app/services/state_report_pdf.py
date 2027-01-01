"""ReportLab multi-page PDF generator for verified MoRTH State/UT annual statistics."""

from __future__ import annotations

from datetime import datetime, timezone
from io import BytesIO
from typing import Any
from xml.sax.saxutils import escape

from reportlab.graphics.charts.barcharts import HorizontalBarChart, VerticalBarChart
from reportlab.graphics.shapes import Drawing, Line, String
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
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

from app.schemas.statistics import (
    StateListResponse,
    StatisticsGrowthResponse,
    StatisticsInsightsResponse,
    StatisticsMultiYearResponse,
    StatisticsOverviewResponse,
    StatisticsRankingsResponse,
    StatisticsTrendsResponse,
)

NAVY = colors.HexColor("#0F1F33")
BLUE = colors.HexColor("#1D4E89")
ORANGE = colors.HexColor("#C25E00")
RED = colors.HexColor("#B42318")
GREEN = colors.HexColor("#166534")
SLATE_BG = colors.HexColor("#F4F6F8")
BORDER = colors.HexColor("#D7DEE6")
MUTED = colors.HexColor("#4F6278")


def _esc(text: object) -> str:
    return escape(str(text))


def _fmt_int(value: int | None) -> str:
    if value is None:
        return "N/A"
    return f"{int(value):,}"


def _fmt_float(value: float | None, digits: int = 1, suffix: str = "") -> str:
    if value is None:
        return "N/A"
    return f"{value:.{digits}f}{suffix}"


def _fmt_signed_int(value: int | None) -> str:
    if value is None:
        return "N/A"
    return f"{int(value):+,}"


def _fmt_signed_pct(value: float | None) -> str:
    if value is None:
        return "N/A"
    return f"{value:+.2f}%"


def _short_label(label: str, limit: int = 22) -> str:
    return label if len(label) <= limit else label[: limit - 1] + "..."


def _source_title(name: str, publication_year: int | None) -> str:
    if publication_year is not None and str(publication_year) not in name:
        return f"{name} ({publication_year})"
    return name


def _vertical_bar_chart(
    labels: list[str],
    values: list[float],
    bar_color: colors.Color,
    *,
    width: float = 480,
    height: float = 155,
    title: str = "",
) -> Drawing:
    drawing = Drawing(width, height)
    if title:
        drawing.add(
            String(
                48,
                height - 12,
                title,
                fontName="Helvetica-Bold",
                fontSize=8.5,
                fillColor=NAVY,
            )
        )
    chart = VerticalBarChart()
    chart.x = 48
    chart.y = 24
    chart.width = width - 64
    chart.height = height - 48
    chart.data = [values]
    chart.bars[0].fillColor = bar_color
    chart.bars[0].strokeColor = bar_color
    chart.categoryAxis.categoryNames = labels
    chart.categoryAxis.labels.fontSize = 8
    chart.categoryAxis.labels.fillColor = NAVY
    chart.valueAxis.valueMin = 0
    chart.valueAxis.labels.fontSize = 7.5
    chart.valueAxis.labels.fillColor = MUTED
    chart.strokeColor = BORDER
    drawing.add(chart)
    return drawing


def _horizontal_bar_chart(
    labels: list[str],
    values: list[float],
    bar_colors: list[colors.Color] | colors.Color,
    *,
    width: float = 490,
    height: float = 185,
    allow_negative: bool = False,
) -> Drawing:
    drawing = Drawing(width, height)
    # Reverse so the first item renders at the top of the horizontal chart
    rev_labels = list(reversed([_short_label(x) for x in labels]))
    rev_values = list(reversed(values))

    chart = HorizontalBarChart()
    chart.x = 128
    chart.y = 22
    chart.width = width - 148
    chart.height = height - 34
    chart.data = [rev_values]
    if isinstance(bar_colors, list):
        rev_colors = list(reversed(bar_colors))
        for idx, clr in enumerate(rev_colors):
            chart.bars[(0, idx)].fillColor = clr
            chart.bars[(0, idx)].strokeColor = clr
    else:
        chart.bars[0].fillColor = bar_colors
        chart.bars[0].strokeColor = bar_colors

    chart.categoryAxis.categoryNames = rev_labels
    chart.categoryAxis.labels.fontSize = 7.5
    chart.categoryAxis.labels.fillColor = NAVY
    chart.valueAxis.labels.fontSize = 7.5
    chart.valueAxis.labels.fillColor = MUTED
    if allow_negative:
        min_v = min(rev_values) if rev_values else 0
        max_v = max(rev_values) if rev_values else 0
        chart.valueAxis.valueMin = min(min_v * 1.15, 0)
        chart.valueAxis.valueMax = max(max_v * 1.15, 0)
    else:
        chart.valueAxis.valueMin = 0
    chart.strokeColor = BORDER
    drawing.add(chart)

    # Subtle legend baseline for empty spacing safety
    if not rev_values:
        drawing.add(Line(128, 22, width - 20, 22, strokeColor=BORDER, strokeWidth=0.5))
    return drawing


def _styled_table(
    rows: list[list[Any]],
    col_widths: list[float],
    *,
    right_align_cols: list[int] | None = None,
    font_size: float = 7.5,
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
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 3.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
    ]
    for col_idx in right_align_cols or []:
        commands.append(("ALIGN", (col_idx, 0), (col_idx, -1), "RIGHT"))
    tbl.setStyle(TableStyle(commands))
    return tbl


def build_state_statistics_pdf(
    *,
    overview: StatisticsOverviewResponse,
    trends: StatisticsTrendsResponse,
    states: StateListResponse,
    rankings: StatisticsRankingsResponse,
    growth: StatisticsGrowthResponse,
    multi_year: StatisticsMultiYearResponse,
    insights: StatisticsInsightsResponse,
) -> bytes:
    """Render a multi-page PDF report from verified MoRTH State/UT aggregate statistics."""
    buffer = BytesIO()
    selected_year = states.year
    rank_label = (
        "Official MoRTH National Rank"
        if rankings.rank_basis == "morth_official"
        else "Derived Rank (from total reported accidents)"
    )

    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=1.5 * cm,
        rightMargin=1.5 * cm,
        topMargin=1.5 * cm,
        bottomMargin=1.5 * cm,
        title=f"RoadShield State & UT Annual Road Accident Report ({selected_year})",
        author="RoadShield Platform",
    )

    styles = getSampleStyleSheet()
    brand_style = ParagraphStyle(
        "RSStateBrand",
        fontName="Helvetica-Bold",
        fontSize=9,
        textColor=ORANGE,
        spaceAfter=3,
    )
    title_style = ParagraphStyle(
        "RSStateTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=18,
        leading=22,
        textColor=NAVY,
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "RSStateSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.5,
        textColor=MUTED,
        spaceAfter=10,
    )
    h2_style = ParagraphStyle(
        "RSStateH2",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=11.5,
        leading=15,
        textColor=BLUE,
        spaceBefore=12,
        spaceAfter=5,
    )
    body_style = ParagraphStyle(
        "RSStateBody",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.6,
        leading=12,
        textColor=NAVY,
        spaceAfter=4,
    )
    note_style = ParagraphStyle(
        "RSStateNote",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=7.8,
        leading=10.5,
        textColor=MUTED,
        spaceAfter=4,
    )

    story: list[Any] = []
    source = states.source
    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    years_list = multi_year.years
    span_label = (
        f"{years_list[0]}–{years_list[-1]}" if len(years_list) >= 2 else str(selected_year)
    )
    trend_for_year = next((t for t in trends.items if t.year == selected_year), None)

    # 1. Cover / Report Header
    story.append(Paragraph("ROADSHIELD &mdash; STATE &amp; UT AGGREGATE REPORT", brand_style))
    story.append(
        Paragraph(
            f"State &amp; UT Annual Road Accident Statistics Report ({selected_year})",
            title_style,
        )
    )
    story.append(
        Paragraph(
            f"Generated on {generated_at} &nbsp;|&nbsp; Data Granularity: State/UT Annual Aggregates Only",
            subtitle_style,
        )
    )

    meta_rows = [
        ["Dataset Source", _esc(_source_title(source.name, source.publication_year))],
        ["Publishing Agency", _esc(source.source_agency)],
        ["Selected Reporting Year", str(selected_year)],
        ["Growth Comparison Period", f"{growth.from_year} to {growth.to_year}"],
        ["Multi-Year Coverage", span_label],
        ["Ranking Basis", rank_label],
        [
            "Source URL",
            _esc(source.source_url) if source.source_url else "Not recorded in database",
        ],
    ]
    meta_table = Table(meta_rows, colWidths=[5.4 * cm, 12.6 * cm])
    meta_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), SLATE_BG),
                ("TEXTCOLOR", (0, 0), (-1, -1), NAVY),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.2),
                ("GRID", (0, 0), (-1, -1), 0.45, BORDER),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(meta_table)
    story.append(Spacer(1, 6))
    story.append(
        Paragraph(
            "<b>Scope Notice:</b> This report covers official State/UT-level annual aggregate road accident "
            "records only. It does <b>not</b> contain individual accident records, fatalities, injuries, "
            "district-level breakdowns, timestamps, or GPS coordinates.",
            note_style,
        )
    )

    # 2. National Summary Metrics
    story.append(Paragraph("1. National Summary Metrics", h2_style))
    nat_total_selected = (
        trend_for_year.national_total_accidents
        if trend_for_year is not None
        else overview.national_total_accidents
    )
    nat_pop_selected = (
        trend_for_year.accidents_per_lakh_population
        if trend_for_year is not None
        else None
    )
    highest_rank = rankings.highest
    lowest_rank = rankings.lowest
    kpi_rows = [
        [
            f"National Total ({selected_year})",
            "States / UTs Covered",
            f"Highest Volume ({selected_year})",
            f"Lowest Volume ({selected_year})",
            f"Nat. Rate / Lakh Pop ({selected_year})",
        ],
        [
            _fmt_int(nat_total_selected),
            str(states.total_count),
            f"{highest_rank.state}\n({_fmt_int(highest_rank.total_accidents)})"
            if highest_rank
            else "N/A",
            f"{lowest_rank.state}\n({_fmt_int(lowest_rank.total_accidents)})"
            if lowest_rank
            else "N/A",
            _fmt_float(nat_pop_selected),
        ],
    ]
    kpi_tbl = Table(kpi_rows, colWidths=[3.6 * cm] * 5)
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
                ("FONTSIZE", (0, 1), (-1, 1), 9.2),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("GRID", (0, 0), (-1, -1), 0.45, BORDER),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(kpi_tbl)
    if selected_year != overview.latest_year:
        story.append(
            Paragraph(
                f"Note: Latest verified reporting year in the database is {overview.latest_year} "
                f"(national total: {_fmt_int(overview.national_total_accidents)}). Summary above reflects "
                f"requested year {selected_year}.",
                note_style,
            )
        )

    # 3. National Year-over-Year Trends
    story.append(Paragraph(f"2. National Year-over-Year Trends ({span_label})", h2_style))
    if trends.items:
        story.append(
            _vertical_bar_chart(
                [str(t.year) for t in trends.items],
                [float(t.national_total_accidents) for t in trends.items],
                BLUE,
                width=500,
                height=145,
                title="Annual National Reported Road Accidents",
            )
        )
        story.append(Spacer(1, 5))
        tr_rows: list[list[Any]] = [
            ["Year", "National Total", "YoY Change", "YoY (%)", "States/UTs", "Per Lakh Pop"]
        ]
        for pt in trends.items:
            tr_rows.append(
                [
                    str(pt.year),
                    _fmt_int(pt.national_total_accidents),
                    _fmt_signed_int(pt.yoy_change),
                    _fmt_signed_pct(pt.yoy_change_pct),
                    str(pt.states_ut_count),
                    _fmt_float(pt.accidents_per_lakh_population),
                ]
            )
        story.append(
            _styled_table(
                tr_rows,
                [2.2 * cm, 3.6 * cm, 3.2 * cm, 2.8 * cm, 2.6 * cm, 3.6 * cm],
                right_align_cols=[1, 2, 3, 4, 5],
                font_size=8.0,
            )
        )

    # Page break before full ranking & annual table
    story.append(PageBreak())

    # 4. State/UT Annual Accident Rankings & Complete Table
    story.append(Paragraph(f"3. State/UT Annual Accident Rankings ({selected_year})", h2_style))
    story.append(
        Paragraph(
            f"<b>Ranking Basis:</b> {rank_label}. All-India Total row is excluded from State/UT rankings.",
            body_style,
        )
    )
    top10 = rankings.items[:10]
    if top10:
        story.append(
            _horizontal_bar_chart(
                [r.state for r in top10],
                [float(r.total_accidents) for r in top10],
                [RED if i == 0 else ORANGE if i < 3 else BLUE for i in range(len(top10))],
                width=500,
                height=165,
            )
        )
        story.append(Spacer(1, 4))

    rank_lookup = {r.state: r.rank for r in rankings.items}
    has_provisional_roads = any(
        r.roads_rate_is_provisional and r.accidents_per_10k_km_roads is not None
        for r in states.items
    )
    state_rows: list[list[Any]] = [
        [
            "Rank",
            "State / UT",
            "Accidents",
            "Share %",
            "Per Lakh Pop",
            "Per 10k Veh.",
            "Per 10k Km Rds",
        ]
    ]
    for row in sorted(
        states.items,
        key=lambda r: (rank_lookup.get(r.state, 999), r.state),
    ):
        r_num = rank_lookup.get(row.state)
        road_str = _fmt_float(row.accidents_per_10k_km_roads)
        if row.accidents_per_10k_km_roads is not None and row.roads_rate_is_provisional:
            road_str = f"{road_str} (P)"
        state_rows.append(
            [
                f"#{r_num}" if r_num is not None else "N/A",
                _esc(row.state),
                _fmt_int(row.total_accidents),
                _fmt_float(row.share_of_total_pct, suffix="%"),
                _fmt_float(row.accidents_per_lakh_population),
                _fmt_float(row.accidents_per_10k_vehicles),
                road_str,
            ]
        )
    story.append(
        _styled_table(
            state_rows,
            [1.2 * cm, 6.2 * cm, 2.2 * cm, 1.8 * cm, 2.2 * cm, 2.1 * cm, 2.3 * cm],
            right_align_cols=[0, 2, 3, 4, 5, 6],
            font_size=6.8,
        )
    )
    if has_provisional_roads:
        story.append(
            Paragraph(
                "<b>(P) Provisional:</b> Road-length-normalized rates for this reporting year are marked "
                "provisional by MoRTH (roads_rate_is_provisional = true). Missing values are shown as N/A.",
                note_style,
            )
        )

    # Page break before growth & population rates
    story.append(PageBreak())

    # 5. State/UT Growth Comparison
    story.append(
        Paragraph(
            f"4. State/UT Growth Comparison ({growth.from_year} to {growth.to_year})",
            h2_style,
        )
    )
    gs = growth.summary
    story.append(
        Paragraph(
            f"States/UTs analyzed: <b>{gs.states_analyzed}</b> &nbsp;|&nbsp; "
            f"Increased: <b>{gs.increased_count}</b> &nbsp;|&nbsp; "
            f"Decreased: <b>{gs.decreased_count}</b> &nbsp;|&nbsp; "
            f"Unchanged: <b>{gs.unchanged_count}</b> &nbsp;|&nbsp; "
            f"Unavailable: <b>{gs.unavailable_count}</b> &nbsp;|&nbsp; "
            f"National change: <b>{_fmt_signed_int(gs.national_abs_change)} "
            f"({_fmt_signed_pct(gs.national_pct_change)})</b>",
            body_style,
        )
    )
    valid_growth = [g for g in growth.items if g.abs_change is not None]
    top_inc = valid_growth[:5]
    top_dec = list(reversed(valid_growth[-5:])) if len(valid_growth) >= 5 else []
    combined_movers = top_inc + [d for d in top_dec if d.state not in {i.state for i in top_inc}]
    if combined_movers:
        story.append(
            _horizontal_bar_chart(
                [m.state for m in combined_movers],
                [float(m.abs_change or 0) for m in combined_movers],
                [RED if (m.abs_change or 0) > 0 else BLUE for m in combined_movers],
                width=500,
                height=165,
                allow_negative=True,
            )
        )
        g_rows: list[list[Any]] = [
            ["State / UT", str(growth.from_year), str(growth.to_year), "Abs Change", "% Change", "Direction"]
        ]
        for m in combined_movers:
            g_rows.append(
                [
                    _esc(m.state),
                    _fmt_int(m.previous_accidents),
                    _fmt_int(m.current_accidents),
                    _fmt_signed_int(m.abs_change),
                    _fmt_signed_pct(m.pct_change),
                    m.direction.capitalize(),
                ]
            )
        story.append(
            _styled_table(
                g_rows,
                [6.2 * cm, 2.3 * cm, 2.3 * cm, 2.4 * cm, 2.3 * cm, 2.5 * cm],
                right_align_cols=[1, 2, 3, 4],
                font_size=7.4,
            )
        )
    story.append(
        Paragraph(
            "Movers are ranked by absolute count change to prevent small-baseline percentage distortion. "
            "Percentage change is reported as N/A whenever the previous count is zero or unavailable.",
            note_style,
        )
    )

    # 6. Population-Normalized Accident Rates
    story.append(Paragraph(f"5. Population-Normalized Accident Rates ({selected_year})", h2_style))
    story.append(
        Paragraph(
            "Accidents per lakh population represents population-normalized accident frequency. "
            "It is not an individual person's probability of being involved in an accident.",
            note_style,
        )
    )
    pop_sorted = sorted(
        [r for r in states.items if r.accidents_per_lakh_population is not None],
        key=lambda r: (-float(r.accidents_per_lakh_population or 0), r.state),
    )
    top_pop = pop_sorted[:10]
    if top_pop:
        story.append(
            _horizontal_bar_chart(
                [p.state for p in top_pop],
                [float(p.accidents_per_lakh_population or 0) for p in top_pop],
                [
                    ORANGE
                    if nat_pop_selected is not None
                    and float(p.accidents_per_lakh_population or 0) > nat_pop_selected
                    else BLUE
                    for p in top_pop
                ],
                width=500,
                height=165,
            )
        )
        pop_rows: list[list[Any]] = [
            ["State / UT", "Per Lakh Pop", "Total Accidents", "vs. National Rate"]
        ]
        for p in top_pop:
            diff_val = (
                float(p.accidents_per_lakh_population) - float(nat_pop_selected)
                if p.accidents_per_lakh_population is not None and nat_pop_selected is not None
                else None
            )
            pop_rows.append(
                [
                    _esc(p.state),
                    _fmt_float(p.accidents_per_lakh_population),
                    _fmt_int(p.total_accidents),
                    f"{diff_val:+.1f}" if diff_val is not None else "N/A",
                ]
            )
        story.append(
            _styled_table(
                pop_rows,
                [7.0 * cm, 3.6 * cm, 3.7 * cm, 3.7 * cm],
                right_align_cols=[1, 2, 3],
                font_size=7.4,
            )
        )

    # Page break before Multi-Year Trajectories & Insights
    story.append(PageBreak())

    # 7. Multi-Year Trajectory Classification
    story.append(Paragraph(f"6. Multi-Year Trajectory Classification ({span_label})", h2_style))
    ms = multi_year.summary
    story.append(
        Paragraph(
            f"Total States/UTs: <b>{ms.total_states}</b> &nbsp;|&nbsp; "
            f"Strictly Increasing: <b>{ms.strictly_increasing_count}</b> &nbsp;|&nbsp; "
            f"Strictly Decreasing: <b>{ms.strictly_decreasing_count}</b> &nbsp;|&nbsp; "
            f"Mixed: <b>{ms.mixed_count}</b> &nbsp;|&nbsp; "
            f"Insufficient Data: <b>{ms.insufficient_data_count}</b>",
            body_style,
        )
    )
    yr_headers = [str(y) for y in years_list]
    my_rows: list[list[Any]] = [
        ["State / UT", *yr_headers, "Span Diff", "Mean/Yr", "Trajectory"]
    ]
    for item in sorted(
        multi_year.items,
        key=lambda i: (-(i.mean_accidents or -1), i.state),
    ):
        yr_vals = [_fmt_int(item.accidents_by_year.get(y)) for y in years_list]
        my_rows.append(
            [
                _esc(item.state),
                *yr_vals,
                _fmt_signed_int(item.abs_change_span),
                _fmt_float(item.mean_accidents),
                item.trajectory.replace("_", " ").title(),
            ]
        )
    yr_col_w = 1.65 * cm
    story.append(
        _styled_table(
            my_rows,
            [5.4 * cm, *[yr_col_w for _ in years_list], 1.85 * cm, 1.85 * cm, 2.3 * cm],
            right_align_cols=list(range(1, 1 + len(years_list) + 2)),
            font_size=6.5,
        )
    )

    # Page break before Insights, Sources & Limitations
    story.append(PageBreak())

    # 8. Deterministic Analytical Insights
    story.append(Paragraph(f"7. Deterministic Analytical Insights ({insights.year})", h2_style))
    story.append(
        Paragraph(
            f"Generated directly from verified database records ({insights.insight_count} observations; "
            f"ranking basis: {'Official MoRTH Rank' if insights.rank_basis == 'morth_official' else 'Derived Rank'}).",
            note_style,
        )
    )
    ins_rows: list[list[Any]] = [["Category / Period", "Observation", "Basis & Limitation"]]
    for ins in insights.insights:
        cat_label = f"<b>{_esc(ins.title)}</b><br/>{_esc(ins.period)}"
        obs_text = _esc(ins.observation)
        basis_txt = f"Metric: {_esc(ins.supporting_metric)}<br/>{_esc(ins.limitation)}"
        ins_rows.append(
            [
                Paragraph(cat_label, note_style),
                Paragraph(obs_text, note_style),
                Paragraph(basis_txt, note_style),
            ]
        )
    story.append(
        _styled_table(
            ins_rows,
            [4.2 * cm, 7.6 * cm, 6.2 * cm],
            font_size=7.2,
        )
    )

    # 9. Data Source Attribution & Methodology
    story.append(Paragraph("8. Data Source Attribution &amp; Methodology", h2_style))
    story.append(
        Paragraph(
            f"&bull; <b>Source:</b> {_esc(_source_title(source.name, source.publication_year))} &mdash; "
            f"{_esc(source.source_agency)}.",
            body_style,
        )
    )
    story.append(
        Paragraph(
            f"&bull; <b>Source URL:</b> {_esc(source.source_url) if source.source_url else 'Not recorded in PostgreSQL (no URL invented).' }",
            body_style,
        )
    )
    story.append(
        Paragraph(
            "&bull; <b>Ranking Rule:</b> Official MoRTH national_rank is used whenever stored for all "
            "States/UTs (2024). Earlier years (2021–2023) use competition ranking (1, 2, 2, 4) derived "
            "strictly from total_accidents descending.",
            body_style,
        )
    )
    story.append(
        Paragraph(
            "&bull; <b>NULL &amp; Zero Rule:</b> Missing values remain NULL/N/A and are never converted "
            "to zero. Legitimate zero values (e.g., Lakshadweep 2024 = 0) are preserved verbatim.",
            body_style,
        )
    )

    # 10. Explicit Limitations & Unavailable Metrics
    story.append(Paragraph("9. Limitations &amp; Unavailable Metrics", h2_style))
    unavail = ", ".join(m.replace("_", " ") for m in source.unavailable_metrics)
    for line in [
        f"Unavailable in this dataset: {unavail}.",
        "All figures are State/UT-level annual aggregates — never individual accident records, district statistics, or GPS hotspot locations.",
        "2022 road-length-normalized rates are provisional values published by MoRTH (roads_rate_is_provisional = true).",
        "2022 vehicle-normalized rates are absent for Ladakh (displayed as N/A); vehicle and road-length rates are unavailable for 2021, 2023, and 2024.",
        "Published State/UT percentage shares are rounded to one decimal place by MoRTH and may sum slightly above or below 100.0%.",
        "Observations describe reported counts only and do not establish causes, crash severity, or policy effectiveness.",
    ]:
        story.append(Paragraph(f"&bull; {_esc(line)}", body_style))

    # Footer on every page
    def _draw_footer(canvas, doc_obj):
        canvas.saveState()
        canvas.setFont("Helvetica", 7.2)
        canvas.setFillColor(MUTED)
        canvas.drawString(
            doc_obj.leftMargin,
            0.9 * cm,
            f"RoadShield — Verified MoRTH State/UT Aggregate Report ({selected_year})  |  Generated {generated_at}",
        )
        canvas.drawRightString(
            A4[0] - doc_obj.rightMargin,
            0.9 * cm,
            f"Page {doc_obj.page}",
        )
        canvas.restoreState()

    doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)
    return buffer.getvalue()
