"""Scikit-learn risk classification & data-readiness pipeline.

Design principles:
- Never trains on fabricated or unverified records.
- Runs mandatory pre-training audits: missing values, duplicates, inconsistencies,
  target class balance, and explicit data-leakage exclusion.
- Documents preprocessing and evaluation metrics (Accuracy, Precision, Recall,
  F1-score, Confusion Matrix) strictly from real holdout evaluation.
- Clearly separates historical concentration scoring from predictive modeling.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

# Columns that directly encode the severity outcome and MUST be excluded to prevent leakage
SEVERITY_LEAKAGE_COLUMNS = frozenset(
    {
        "severity",
        "fatalities",
        "injuries",
        "death_count",
        "serious_injury_count",
        "minor_injury_count",
    }
)

MIN_TRAINING_ROWS = 100
MIN_SAMPLES_PER_CLASS = 15


@dataclass(frozen=True)
class DatasetAuditReport:
    total_rows: int
    duplicate_rows: int
    missing_values: dict[str, int]
    inconsistent_rows: int
    inconsistency_notes: list[str]
    target_column: str
    class_distribution: dict[str, int]
    excluded_leakage_columns: list[str]
    ready_for_training: bool
    blocking_reasons: list[str] = field(default_factory=list)


def audit_dataframe_for_training(
    df: Any,
    *,
    target_column: str = "severity",
    candidate_features: list[str] | None = None,
) -> DatasetAuditReport:
    """Inspect a Pandas DataFrame before any model training occurs."""
    total_rows = int(len(df))
    duplicate_rows = int(df.duplicated().sum()) if total_rows > 0 else 0
    missing_values = {
        str(col): int(df[col].isna().sum())
        for col in df.columns
        if int(df[col].isna().sum()) > 0
    }

    inconsistent_rows = 0
    inconsistency_notes: list[str] = []

    if "fatalities" in df.columns:
        neg_fat = int((df["fatalities"].fillna(0) < 0).sum())
        if neg_fat > 0:
            inconsistent_rows += neg_fat
            inconsistency_notes.append(f"{neg_fat} row(s) have negative fatalities.")

    if "injuries" in df.columns:
        neg_inj = int((df["injuries"].fillna(0) < 0).sum())
        if neg_inj > 0:
            inconsistent_rows += neg_inj
            inconsistency_notes.append(f"{neg_inj} row(s) have negative injuries.")

    if "latitude" in df.columns and "longitude" in df.columns:
        bad_lat = df["latitude"].notna() & ~df["latitude"].between(-90, 90)
        bad_lng = df["longitude"].notna() & ~df["longitude"].between(-180, 180)
        bad_coords = int((bad_lat | bad_lng).sum())
        if bad_coords > 0:
            inconsistent_rows += bad_coords
            inconsistency_notes.append(f"{bad_coords} row(s) have invalid WGS 84 coordinates.")

    if target_column in df.columns and "fatalities" in df.columns:
        fatal_zero = int(
            (
                df[target_column].astype(str).str.lower().str.contains("fatal", na=False)
                & (df["fatalities"].fillna(0) == 0)
            ).sum()
        )
        if fatal_zero > 0:
            inconsistent_rows += fatal_zero
            inconsistency_notes.append(
                f"{fatal_zero} row(s) labeled fatal with 0 recorded fatalities."
            )

    class_distribution: dict[str, int] = {}
    if target_column in df.columns and total_rows > 0:
        counts = df[target_column].dropna().astype(str).value_counts().to_dict()
        class_distribution = {str(k): int(v) for k, v in counts.items()}

    excluded_leakage = sorted(
        col for col in (candidate_features or list(df.columns)) if col in SEVERITY_LEAKAGE_COLUMNS
    )

    blocking_reasons: list[str] = []
    if total_rows < MIN_TRAINING_ROWS:
        blocking_reasons.append(
            f"At least {MIN_TRAINING_ROWS} verified incident-level records are required "
            f"(found {total_rows})."
        )
    if target_column not in df.columns:
        blocking_reasons.append(f"Target column '{target_column}' is missing.")
    elif len(class_distribution) < 2:
        blocking_reasons.append(
            f"At least 2 distinct target classes are required in '{target_column}' "
            f"(found {len(class_distribution)})."
        )
    else:
        small_classes = [
            f"{cls} ({cnt})"
            for cls, cnt in class_distribution.items()
            if cnt < MIN_SAMPLES_PER_CLASS
        ]
        if small_classes:
            blocking_reasons.append(
                f"Each class needs at least {MIN_SAMPLES_PER_CLASS} records; "
                f"under-represented: {', '.join(small_classes)}."
            )
    if duplicate_rows > 0:
        blocking_reasons.append(
            f"Resolve {duplicate_rows} duplicate row(s) before training to prevent leakage."
        )
    if inconsistent_rows > 0:
        blocking_reasons.append(
            f"Review {inconsistent_rows} inconsistent record(s) before training."
        )

    return DatasetAuditReport(
        total_rows=total_rows,
        duplicate_rows=duplicate_rows,
        missing_values=missing_values,
        inconsistent_rows=inconsistent_rows,
        inconsistency_notes=inconsistency_notes,
        target_column=target_column,
        class_distribution=class_distribution,
        excluded_leakage_columns=excluded_leakage,
        ready_for_training=len(blocking_reasons) == 0,
        blocking_reasons=blocking_reasons,
    )


def train_severity_classifier(
    df: Any,
    *,
    feature_columns: list[str],
    target_column: str = "severity",
    random_state: int = 42,
) -> dict[str, Any]:
    """Train and evaluate a documented Scikit-learn severity classifier.

    Raises ValueError if the dataset fails mandatory audit checks or contains leakage columns.
    """
    safe_features = [col for col in feature_columns if col not in SEVERITY_LEAKAGE_COLUMNS]
    audit = audit_dataframe_for_training(
        df,
        target_column=target_column,
        candidate_features=feature_columns,
    )
    if not audit.ready_for_training:
        raise ValueError(
            "Dataset is not ready for training: " + " ".join(audit.blocking_reasons)
        )
    if not safe_features:
        raise ValueError("No non-leaking feature columns are available for training.")

    # Lazy imports keep lightweight modules usable without loading sklearn until training runs.
    from sklearn.compose import ColumnTransformer
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.impute import SimpleImputer
    from sklearn.metrics import (
        accuracy_score,
        confusion_matrix,
        f1_score,
        precision_score,
        recall_score,
    )
    from sklearn.model_selection import train_test_split
    from sklearn.pipeline import Pipeline
    from sklearn.preprocessing import OneHotEncoder

    X = df[safe_features].copy()
    y = df[target_column].astype(str).copy()

    numeric_cols = [col for col in safe_features if X[col].dtype.kind in "ifb"]
    categorical_cols = [col for col in safe_features if col not in numeric_cols]

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", SimpleImputer(strategy="median"), numeric_cols),
            (
                "cat",
                Pipeline(
                    [
                        ("impute", SimpleImputer(strategy="most_frequent")),
                        ("encode", OneHotEncoder(handle_unknown="ignore")),
                    ]
                ),
                categorical_cols,
            ),
        ]
    )

    pipeline = Pipeline(
        [
            ("preprocess", preprocessor),
            (
                "model",
                RandomForestClassifier(
                    n_estimators=200,
                    class_weight="balanced",
                    random_state=random_state,
                ),
            ),
        ]
    )

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.2,
        stratify=y,
        random_state=random_state,
    )

    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)
    labels = sorted(y.unique().tolist())

    return {
        "model_name": "RandomForestClassifier (balanced class weights)",
        "task_type": "severity_classification",
        "training_methodology": (
            f"80% stratified training split ({len(X_train)} rows) with median/mode "
            "imputation and one-hot encoding inside a Scikit-learn Pipeline."
        ),
        "testing_methodology": (
            f"20% held-out stratified test split ({len(X_test)} rows) never seen "
            "during preprocessing fitting or model training."
        ),
        "preprocessing_summary": (
            f"Excluded leakage columns ({', '.join(audit.excluded_leakage_columns) or 'none'}). "
            f"Numeric features: {numeric_cols}. Categorical features: {categorical_cols}."
        ),
        "feature_columns": safe_features,
        "training_rows": int(len(X_train)),
        "testing_rows": int(len(X_test)),
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "precision_weighted": round(
            float(precision_score(y_test, y_pred, average="weighted", zero_division=0)),
            4,
        ),
        "recall_weighted": round(
            float(recall_score(y_test, y_pred, average="weighted", zero_division=0)),
            4,
        ),
        "f1_weighted": round(
            float(f1_score(y_test, y_pred, average="weighted", zero_division=0)),
            4,
        ),
        "confusion_labels": labels,
        "confusion_matrix": confusion_matrix(y_test, y_pred, labels=labels).tolist(),
    }
