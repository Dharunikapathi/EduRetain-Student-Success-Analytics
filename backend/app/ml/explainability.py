import os
import shap
import numpy as np
import pandas as pd
from typing import List, Dict, Any
from app.ml.feature_engineering import FEATURE_COLUMNS, FEATURE_DISPLAY_NAMES
from app.ml.model import load_models
from app.core.logging import log


def compute_shap_values(features_df: pd.DataFrame) -> Dict[str, Any]:
    """
    Compute SHAP values using the trained XGBoost model (faster SHAP support).
    Returns per-student SHAP values and global importance.
    """
    rf_model, xgb_model, feature_cols = load_models()
    if xgb_model is None:
        log.warning("No model loaded for SHAP computation")
        return {}

    X = features_df[FEATURE_COLUMNS].fillna(0)

    try:
        explainer = shap.TreeExplainer(xgb_model)
        shap_vals = explainer.shap_values(X)

        # For binary classification, shap_vals shape: (n_samples, n_features)
        if isinstance(shap_vals, list):
            shap_vals = shap_vals[1]  # Take class 1 (risk=1) SHAP values

        result = {}
        for i, idx in enumerate(features_df.index):
            student_shap = shap_vals[i]
            feature_contributions = []
            for j, feat in enumerate(FEATURE_COLUMNS):
                contribution = float(student_shap[j])
                feature_contributions.append({
                    "feature": feat,
                    "display_name": FEATURE_DISPLAY_NAMES.get(feat, feat),
                    "value": float(X.iloc[i][feat]),
                    "shap_value": contribution,
                    "impact": "increases_risk" if contribution > 0 else "decreases_risk",
                })

            # Sort by absolute SHAP value
            feature_contributions.sort(key=lambda x: abs(x["shap_value"]), reverse=True)
            result[idx] = feature_contributions

        return result

    except Exception as e:
        log.error(f"SHAP computation failed: {e}")
        return {}


def get_top_factors(shap_contributions: List[Dict], top_n: int = 5) -> List[Dict]:
    """Return the top N most influential factors for a student's risk."""
    if not shap_contributions:
        return []
    return shap_contributions[:top_n]


def generate_risk_explanation(
    risk_score: float,
    risk_category: str,
    top_factors: List[Dict]
) -> str:
    """Generate a human-readable explanation of the risk prediction."""
    explanations = []

    for factor in top_factors[:3]:
        feat = factor["feature"]
        val = factor["value"]
        impact = factor["impact"]

        if feat == "submission_rate" and impact == "increases_risk":
            explanations.append(f"Low assessment submission rate ({val*100:.0f}%)")
        elif feat == "avg_score" and impact == "increases_risk":
            explanations.append(f"Below-average assessment scores ({val:.1f}/100)")
        elif feat == "total_clicks" and impact == "increases_risk":
            explanations.append(f"Very low LMS activity ({int(val)} total clicks)")
        elif feat == "login_frequency" and impact == "increases_risk":
            explanations.append(f"Low login frequency ({val:.1f} logins/week)")
        elif feat == "active_weeks" and impact == "increases_risk":
            explanations.append(f"Few active weeks ({int(val)} weeks with activity)")
        elif feat == "engagement_trend" and impact == "increases_risk":
            explanations.append("Declining engagement trend over time")
        elif feat == "num_prev_attempts" and impact == "increases_risk":
            explanations.append(f"Multiple previous course attempts ({int(val)})")
        else:
            explanations.append(factor["display_name"])

    if not explanations:
        explanations = ["Insufficient engagement data to provide detailed explanation"]

    return "; ".join(explanations)
