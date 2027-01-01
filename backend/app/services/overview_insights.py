"""Data-grounded insight builder for the Road Safety Overview dashboard."""

from app.schemas.overview import DistributionItem, InsightItem, TimeSeriesPoint


def build_overview_insights(
    *,
    total_accidents: int,
    time_series: list[TimeSeriesPoint],
    severity_distribution: list[DistributionItem],
    category_distribution: list[DistributionItem],
    location_breakdown: list[tuple[str, int]],
) -> list[InsightItem]:
    """Derive plain-language insights strictly from aggregated real records."""
    if total_accidents <= 0:
        return []

    insights: list[InsightItem] = []

    # 1. Year-over-year trend (only when at least 2 distinct years are present)
    if len(time_series) >= 2:
        ordered = sorted(time_series, key=lambda item: item.year)
        prev = ordered[-2]
        curr = ordered[-1]
        if prev.accidents > 0:
            delta = curr.accidents - prev.accidents
            pct = (delta / prev.accidents) * 100.0
            direction = "increased" if delta > 0 else "decreased" if delta < 0 else "remained flat"
            if delta == 0:
                description = (
                    f"Recorded accidents remained unchanged between {prev.year} and {curr.year}."
                )
            else:
                description = (
                    f"Recorded accidents {direction} by {abs(pct):.1f}% from "
                    f"{prev.year} to {curr.year}."
                )
            insights.append(
                InsightItem(
                    category="trend",
                    title=f"Year-over-year change ({prev.year}–{curr.year})",
                    description=description,
                    evidence=f"{prev.year}: {prev.accidents:,} | {curr.year}: {curr.accidents:,}",
                )
            )

    # 2. High-severity share (only when fatal records exist)
    fatal_item = next(
        (item for item in severity_distribution if item.key.lower() == "fatal"),
        None,
    )
    if fatal_item is not None and fatal_item.count > 0:
        insights.append(
            InsightItem(
                category="severity",
                title="Fatal accident proportion",
                description=(
                    f"Fatal collisions account for {fatal_item.percentage:.1f}% of "
                    f"verified recorded accidents in the current selection."
                ),
                evidence=f"{fatal_item.count:,} of {total_accidents:,} recorded accidents",
            )
        )

    # 3. Geographic concentration (only when at least 2 locations are present)
    if len(location_breakdown) >= 2:
        top_name, top_count = location_breakdown[0]
        top_pct = (top_count / total_accidents) * 100.0
        insights.append(
            InsightItem(
                category="geography",
                title="Highest recorded concentration",
                description=(
                    f"{top_name} accounts for {top_pct:.1f}% of verified accidents "
                    f"across {len(location_breakdown)} recorded locations."
                ),
                evidence=f"{top_count:,} of {total_accidents:,} recorded accidents",
            )
        )

    # 4. Leading accident category (only when categories are populated)
    if category_distribution:
        top_cat = category_distribution[0]
        insights.append(
            InsightItem(
                category="distribution",
                title="Most frequent recorded category",
                description=(
                    f"{top_cat.label} is the most frequently recorded category, "
                    f"representing {top_cat.percentage:.1f}% of categorized records."
                ),
                evidence=f"{top_cat.count:,} categorized accidents",
            )
        )

    return insights
