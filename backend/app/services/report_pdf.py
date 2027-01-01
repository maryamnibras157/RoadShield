"""Professional ReportLab PDF generator for RoadShield academic & safety reports."""

from __future__ import annotations

from datetime import datetime, timezone
from io import BytesIO
from typing import Any

from reportlab.graphics.charts.barcharts import VerticalBarChart
from reportlab.graphics.shapes import Drawing
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

NAVY = colors.HexColor("#0F1F33")
BLUE = colors.HexColor("#1D4E89")
ORANGE = colors.HexColor("#C25E00")
RED = colors.HexColor("#B42318")
SLATE_BG = colors.HexColor("#F4F6F8")
BORDER = colors.HexColor("#D7DEE6")
MUTED = colors.HexColor("#4F6278")


def _build_bar_chart(
    labels: list[str],
    values: list[int],
    bar_color: colors.Color,
    *,
    width: float = 450,
    height: float = 155,
) -> Drawing:
    drawing = Drawing(width, height)
    chart = VerticalBarChart()
    chart.x = 42
    chart.y = 26
    chart.width = width - 64
    chart.height = height - 42
    chart.data = [values]
    chart.bars[0].fillColor = bar_color
    chart.bars[0].strokeColor = bar_color
    chart.categoryAxis.categoryNames = labels
    chart.categoryAxis.labels.fontSize = 8
    chart.categoryAxis.labels.fillColor = NAVY
    chart.valueAxis.valueMin = 0
    chart.valueAxis.labels.fontSize = 8
    chart.valueAxis.labels.fillColor = MUTED
    chart.strokeColor = BORDER
    drawing.add(chart)
    return drawing


def build_road_safety_pdf(context: dict[str, Any]) -> bytes:
    """Render a structured, publication-grade RoadShield PDF report into memory."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=1.8 * cm,
        rightMargin=1.8 * cm,
        topMargin=1.8 * cm,
        bottomMargin=1.8 * cm,
        title="RoadShield Road Safety Intelligence Report",
        author="RoadShield Platform",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "RSTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=20,
        leading=24,
        textColor=NAVY,
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "RSSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=10,
        textColor=MUTED,
        spaceAfter=14,
    )
    h2_style = ParagraphStyle(
        "RSH2",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=12,
        leading=16,
        textColor=BLUE,
        spaceBefore=14,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "RSBody",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.2,
        leading=13,
        textColor=NAVY,
        spaceAfter=5,
    )
    small_style = ParagraphStyle(
        "RSSmall",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.2,
        leading=11,
        textColor=MUTED,
    )

    story: list[Any] = []

    # Header block — Section 1, 2, 3
    story.append(Paragraph("ROADSHIELD", ParagraphStyle("Brand", fontName="Helvetica-Bold", fontSize=9, textColor=ORANGE, spaceAfter=4)))
    story.append(Paragraph("Road Accident Hotspot Detection &amp; Road Safety Intelligence Report", title_style))
    generated = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    story.append(Paragraph(f"Generated on {generated} &nbsp;|&nbsp; Geographic Intelligence Report", subtitle_style))

    meta_rows = [
        ["Selected Geographic Region", context["region_label"]],
        ["Analysis Period", context["analysis_period"]],
        ["Data Status", "Verified records loaded" if context["data_available"] else "No verified records available"],
        ["Map Reference System", "EPSG:4326 (WGS 84) / OpenStreetMap"],
    ]
    if context.get("map_bounds"):
        b = context["map_bounds"]
        meta_rows.append([
            "Verified Coordinate Extent",
            f"Lat {b['min_lat']:.4f} to {b['max_lat']:.4f} | Lng {b['min_lng']:.4f} to {b['max_lng']:.4f}",
        ])

    meta_table = Table(meta_rows, colWidths=[5.6 * cm, 11.8 * cm])
    meta_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), SLATE_BG),
            ("TEXTCOLOR", (0, 0), (-1, -1), NAVY),
            ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8.8),
            ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
            ("PADDING", (0, 0), (-1, -1), 6),
        ])
    )
    story.append(meta_table)
    story.append(Spacer(1, 10))

    # Section 4: Accident Statistics
    story.append(Paragraph("1. Accident Statistics", h2_style))
    if not context["data_available"]:
        story.append(
            Paragraph(
                "No verified data available for the selected filters. No statistics, charts, "
                "or map coordinates have been fabricated in this report.",
                body_style,
            )
        )
    else:
        stats = context["stats"]
        stat_table = Table(
            [
                ["Total Accidents", "Total Fatalities", "Total Injuries", "Identified Hotspots"],
                [
                    f"{stats['total_accidents']:,}",
                    f"{stats['total_fatalities']:,}",
                    f"{stats['total_injuries']:,}",
                    f"{stats['total_hotspots']:,}",
                ],
            ],
            colWidths=[4.35 * cm] * 4,
        )
        stat_table.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 8.5),
                ("FONTSIZE", (0, 1), (-1, 1), 13),
                ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ])
        )
        story.append(stat_table)

    # Section 5: Accident Trends
    story.append(Paragraph("2. Accident Trends", h2_style))
    trends = context["trends"]
    if trends:
        story.append(
            _build_bar_chart(
                [str(item["year"]) for item in trends],
                [int(item["accidents"]) for item in trends],
                BLUE,
            )
        )
        trend_table_data = [["Year", "Accidents", "Fatalities", "Injuries"]] + [
            [str(t["year"]), f"{t['accidents']:,}", f"{t['fatalities']:,}", f"{t['injuries']:,}"]
            for t in trends
        ]
        t_table = Table(trend_table_data, colWidths=[3.5 * cm, 4.5 * cm, 4.5 * cm, 4.9 * cm])
        t_table.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), SLATE_BG),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
                ("PADDING", (0, 0), (-1, -1), 5),
            ])
        )
        story.append(t_table)
    else:
        story.append(Paragraph("No verified yearly trend records available for this selection.", body_style))

    # Section 6: Severity Analysis
    story.append(Paragraph("3. Severity Analysis", h2_style))
    severity_rows = context["severity_breakdown"]
    if severity_rows:
        story.append(
            _build_bar_chart(
                [str(s["label"])[:14] for s in severity_rows],
                [int(s["count"]) for s in severity_rows],
                RED,
            )
        )
        sev_data = [["Severity", "Count", "Share (%)"]] + [
            [s["label"], f"{s['count']:,}", f"{s['percentage']:.1f}%"]
            for s in severity_rows
        ]
        s_table = Table(sev_data, colWidths=[8.4 * cm, 4.5 * cm, 4.5 * cm])
        s_table.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), SLATE_BG),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
                ("PADDING", (0, 0), (-1, -1), 5),
            ])
        )
        story.append(s_table)
    else:
        story.append(Paragraph("No verified severity breakdown available.", body_style))

    # Section 7: Hotspot Findings & Map Information
    story.append(Paragraph("4. Hotspot Findings &amp; Geographic Context", h2_style))
    hotspots = context["hotspots"]
    if hotspots:
        hs_data = [["ID", "Location / Label", "Records", "Period", "Method"]] + [
            [
                h["hotspot_code"],
                f"{h['label']} ({h['district'] or h['state']})",
                f"{h['accident_count']:,}",
                h["analysis_period"] or "—",
                (h["method"] or "Documented")[:34],
            ]
            for h in hotspots[:12]
        ]
        h_table = Table(hs_data, colWidths=[2.6 * cm, 5.4 * cm, 2.0 * cm, 2.4 * cm, 5.0 * cm])
        h_table.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), SLATE_BG),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 7.8),
                ("ALIGN", (2, 0), (2, -1), "RIGHT"),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
                ("PADDING", (0, 0), (-1, -1), 4.5),
            ])
        )
        story.append(h_table)
    else:
        story.append(Paragraph("No verified hotspot zones identified for this selection yet.", body_style))

    # Section 8: Risk Analysis / Model Evaluation
    story.append(Paragraph("5. Risk Analysis &amp; Predictive Model Evaluation", h2_style))
    ml = context.get("model_evaluation")
    if ml:
        story.append(
            Paragraph(
                f"Model: <b>{ml['model_name']}</b> &nbsp;|&nbsp; Task: {ml['task_type']} &nbsp;|&nbsp; "
                f"Accuracy: {ml['accuracy'] * 100:.1f}% &nbsp;|&nbsp; Precision: {ml['precision_weighted'] * 100:.1f}% "
                f"&nbsp;|&nbsp; Recall: {ml['recall_weighted'] * 100:.1f}% &nbsp;|&nbsp; F1: {ml['f1_weighted'] * 100:.1f}%",
                body_style,
            )
        )
        story.append(Paragraph(f"Training methodology: {ml['training_methodology']}", small_style))
        story.append(Paragraph(f"Testing methodology: {ml['testing_methodology']}", small_style))
    else:
        story.append(
            Paragraph(
                "No trained Scikit-learn model evaluation is stored yet. Historical hotspot identification "
                "must not be interpreted as guaranteed future accident prediction.",
                body_style,
            )
        )

    # Section 9: Decision Support Recommendations
    story.append(Paragraph("6. Decision Support — Recommended Road Safety Actions", h2_style))
    recommendations = context["recommendations"]
    if recommendations:
        for idx, rec in enumerate(recommendations, start=1):
            story.append(
                Paragraph(
                    f"<b>{idx}. [{rec['priority_level'].upper()}] {rec['category']} — {rec['identified_issue']}</b><br/>"
                    f"Geographic area: {rec['geographic_area']}<br/>"
                    f"Supporting data: {rec['supporting_data']}<br/>"
                    f"Suggested intervention: {rec['suggested_intervention']}<br/>"
                    f"Reason: {rec['reason_for_recommendation']}<br/>"
                    f"Limitations: {rec['data_limitations']}",
                    small_style,
                )
            )
            story.append(Spacer(1, 5))
    else:
        story.append(
            Paragraph(
                "No evidence-based recommendations generated because no verified records match the selected filters.",
                body_style,
            )
        )

    # Section 10: Data Sources
    story.append(Paragraph("7. Data Sources", h2_style))
    sources = context["sources"]
    if sources:
        for src in sources:
            yr = f" ({src['publication_year']})" if src["publication_year"] else ""
            story.append(Paragraph(f"&bull; <b>{src['name']}</b> — {src['source_agency']}{yr} [{src['region_scope']}]", body_style))
    else:
        story.append(Paragraph("No verified dataset sources are currently imported.", body_style))

    # Section 11: Methodology
    story.append(Paragraph("8. Methodology", h2_style))
    for step in context["methodology"]:
        story.append(Paragraph(f"&bull; {step}", body_style))

    # Section 12: Limitations
    story.append(Paragraph("9. Limitations &amp; Responsible Use", h2_style))
    for lim in context["limitations"]:
        story.append(Paragraph(f"&bull; {lim}", body_style))

    doc.build(story)
    buffer.seek(0)
    return buffer.getvalue()
