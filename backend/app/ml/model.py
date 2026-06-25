import os
import time
import joblib
import numpy as np
import pandas as pd
from datetime import datetime
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.preprocessing import label_binarize
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    confusion_matrix, classification_report
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

from app.core.config import settings
from app.core.logging import log
from app.ml.feature_engineering import FEATURE_COLUMNS


# Risk category thresholds (probability of withdrawal/failure)
RISK_THRESHOLDS = {
    "Low": (0.0, 0.30),
    "Medium": (0.30, 0.55),
    "High": (0.55, 0.75),
    "Critical": (0.75, 1.01),
}


def get_risk_category(risk_score: float) -> str:
    for category, (low, high) in RISK_THRESHOLDS.items():
        if low <= risk_score < high:
            return category
    return "Critical"


def train_model(df: pd.DataFrame) -> dict:
    """
    Train the ensemble risk prediction model.
    Returns metrics and saves model to disk.
    """
    start_time = time.time()
    log.info(f"Starting model training with {len(df)} samples")

    # Filter to labeled data only
    df_labeled = df[df["target"] >= 0].copy()
    log.info(f"Labeled samples: {len(df_labeled)}")

    if len(df_labeled) < 50:
        raise ValueError(f"Insufficient labeled training data: {len(df_labeled)} samples (need >= 50)")

    # Build binary risk target: 0=Pass/Distinction, 1=Fail/Withdrawn
    df_labeled["risk_binary"] = (df_labeled["target"] >= 2).astype(int)

    X = df_labeled[FEATURE_COLUMNS].fillna(0)
    y = df_labeled["risk_binary"]

    # Train-test split
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    # ── RANDOM FOREST ──────────────────────────────
    rf_model = RandomForestClassifier(
        n_estimators=200,
        max_depth=12,
        min_samples_split=5,
        min_samples_leaf=2,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
    )

    # ── XGBOOST ────────────────────────────────────
    xgb_model = XGBClassifier(
        n_estimators=200,
        max_depth=6,
        learning_rate=0.05,
        subsample=0.8,
        colsample_bytree=0.8,
        scale_pos_weight=(y_train == 0).sum() / max((y_train == 1).sum(), 1),
        random_state=42,
        eval_metric="logloss",
        verbosity=0,
    )

    # Train both models
    log.info("Training Random Forest...")
    rf_model.fit(X_train, y_train)

    log.info("Training XGBoost...")
    xgb_model.fit(X_train, y_train)

    # Ensemble via probability averaging
    rf_proba = rf_model.predict_proba(X_test)[:, 1]
    xgb_proba = xgb_model.predict_proba(X_test)[:, 1]
    ensemble_proba = (rf_proba * 0.5 + xgb_proba * 0.5)
    y_pred = (ensemble_proba >= 0.5).astype(int)

    # ── METRICS ────────────────────────────────────
    acc = accuracy_score(y_test, y_pred)
    prec = precision_score(y_test, y_pred, zero_division=0)
    rec = recall_score(y_test, y_pred, zero_division=0)
    f1 = f1_score(y_test, y_pred, zero_division=0)
    cm = confusion_matrix(y_test, y_pred).tolist()

    # Feature importance (average of RF and XGB)
    rf_importance = rf_model.feature_importances_
    xgb_importance = xgb_model.feature_importances_
    avg_importance = (rf_importance + xgb_importance) / 2

    feature_importance = [
        {"feature": feat, "importance": float(imp)}
        for feat, imp in zip(FEATURE_COLUMNS, avg_importance)
    ]
    feature_importance.sort(key=lambda x: x["importance"], reverse=True)

    training_time = time.time() - start_time

    # ── SAVE MODELS ────────────────────────────────
    model_version = datetime.now().strftime("%Y%m%d_%H%M%S")
    os.makedirs(settings.MODEL_PATH, exist_ok=True)

    joblib.dump(rf_model, os.path.join(settings.MODEL_PATH, "rf_model.pkl"))
    joblib.dump(xgb_model, os.path.join(settings.MODEL_PATH, "xgb_model.pkl"))
    joblib.dump(FEATURE_COLUMNS, os.path.join(settings.MODEL_PATH, "feature_columns.pkl"))

    # Save version
    with open(os.path.join(settings.MODEL_PATH, "model_version.txt"), "w") as f:
        f.write(model_version)

    log.info(f"Model training complete. Accuracy: {acc:.4f}, F1: {f1:.4f}, Time: {training_time:.1f}s")

    return {
        "accuracy": float(acc),
        "precision": float(prec),
        "recall": float(rec),
        "f1_score": float(f1),
        "confusion_matrix": cm,
        "feature_importance": feature_importance,
        "num_students": len(df_labeled),
        "training_time_seconds": float(training_time),
        "model_version": model_version,
    }


def load_models():
    """Load trained models from disk."""
    rf_path = os.path.join(settings.MODEL_PATH, "rf_model.pkl")
    xgb_path = os.path.join(settings.MODEL_PATH, "xgb_model.pkl")

    if not os.path.exists(rf_path) or not os.path.exists(xgb_path):
        return None, None, None

    rf_model = joblib.load(rf_path)
    xgb_model = joblib.load(xgb_path)
    feature_cols = joblib.load(os.path.join(settings.MODEL_PATH, "feature_columns.pkl"))
    return rf_model, xgb_model, feature_cols


def predict_risk(df: pd.DataFrame) -> pd.DataFrame:
    """
    Generate risk predictions for all students in DataFrame.
    Returns DataFrame with risk_score and risk_category columns.
    """
    rf_model, xgb_model, feature_cols = load_models()

    if rf_model is None:
        log.warning("No trained model found. Generating heuristic risk scores.")
        return _heuristic_risk_scores(df)

    X = df[FEATURE_COLUMNS].fillna(0)

    rf_proba = rf_model.predict_proba(X)[:, 1]
    xgb_proba = xgb_model.predict_proba(X)[:, 1]
    ensemble_proba = (rf_proba * 0.5 + xgb_proba * 0.5)

    df = df.copy()
    df["risk_score"] = ensemble_proba
    df["risk_category"] = df["risk_score"].apply(get_risk_category)

    return df


def _heuristic_risk_scores(df: pd.DataFrame) -> pd.DataFrame:
    """Compute heuristic risk scores when no model is trained yet."""
    df = df.copy()

    scores = pd.Series(0.5, index=df.index)

    # Lower submission rate = higher risk
    if "submission_rate" in df.columns:
        scores -= df["submission_rate"].fillna(0) * 0.2

    # Lower avg_score = higher risk
    if "avg_score" in df.columns:
        scores += (1 - df["avg_score"].fillna(50) / 100) * 0.25

    # Less activity = higher risk
    if "avg_weekly_clicks" in df.columns:
        max_clicks = df["avg_weekly_clicks"].max()
        if max_clicks > 0:
            scores += (1 - df["avg_weekly_clicks"].fillna(0) / max_clicks) * 0.2

    # Previous attempts = higher risk
    if "num_prev_attempts" in df.columns:
        scores += df["num_prev_attempts"].fillna(0).clip(0, 3) * 0.05

    df["risk_score"] = scores.clip(0.0, 1.0)
    df["risk_category"] = df["risk_score"].apply(get_risk_category)

    return df


def get_model_version() -> str:
    version_path = os.path.join(settings.MODEL_PATH, "model_version.txt")
    if os.path.exists(version_path):
        with open(version_path) as f:
            return f.read().strip()
    return "not_trained"
