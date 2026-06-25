"""
Prediction service — runs inference using the trained model stored on disk.
Called by the API to score individual students or run batch re-scoring.
"""
import os
import joblib
import numpy as np
import pandas as pd
from datetime import datetime
from typing import Optional, List, Dict, Any
from sqlalchemy.orm import Session

from app.db.models import Student, RiskPrediction, RiskCategory, WeeklyActivity, StudentAssessment
from app.core.config import settings
from app.core.logging import log


def _load_model():
    model_file = os.path.join(settings.MODEL_PATH, "risk_model.pkl")
    if not os.path.exists(model_file):
        return None, None
    bundle = joblib.load(model_file)
    return bundle.get("model"), bundle.get("scaler")


def _build_feature_vector(student: Student, db: Session) -> Optional[Dict[str, Any]]:
    """Build a feature dict for a single student."""
    try:
        weekly = db.query(WeeklyActivity).filter(
            WeeklyActivity.student_id == student.id
        ).all()

        total_clicks = sum(w.total_clicks for w in weekly)
        avg_weekly_clicks = total_clicks / max(len(weekly), 1)
        weeks_active = sum(1 for w in weekly if w.total_clicks > 0)

        assessments = db.query(StudentAssessment).filter(
            StudentAssessment.student_id == student.id
        ).all()
        scores = [a.score for a in assessments if a.score is not None]
        avg_score = np.mean(scores) if scores else 0.0
        min_score = np.min(scores) if scores else 0.0
        missing_assessments = sum(1 for a in assessments if a.score is None)

        age_map = {"0-35": 0, "35-55": 1, "55<=": 2}
        edu_map = {
            "No Formal quals": 0, "Lower Than A Level": 1,
            "A Level or Equivalent": 2, "HE Qualification": 3,
            "Post Graduate Qualification": 4
        }
        imd_map = {
            "0-10%": 0, "10-20": 1, "20-30%": 2, "30-40%": 3, "40-50%": 4,
            "50-60%": 5, "60-70%": 6, "70-80%": 7, "80-90%": 8, "90-100%": 9
        }

        features = {
            "total_clicks": float(total_clicks),
            "avg_weekly_clicks": float(avg_weekly_clicks),
            "weeks_active": float(weeks_active),
            "avg_score": float(avg_score),
            "min_score": float(min_score),
            "missing_assessments": float(missing_assessments),
            "num_of_prev_attempts": float(student.num_of_prev_attempts or 0),
            "studied_credits": float(student.studied_credits or 60),
            "age_band_enc": float(age_map.get(student.age_band or "", 0)),
            "highest_education_enc": float(edu_map.get(student.highest_education or "", 1)),
            "imd_band_enc": float(imd_map.get(student.imd_band or "", 5)),
            "disability_enc": 1.0 if student.disability == "Y" else 0.0,
            "gender_enc": 1.0 if student.gender == "M" else 0.0,
            "engagement_score": float(student.engagement_score or 0.0),
        }
        return features
    except Exception as e:
        log.error(f"Feature extraction error for student {student.id}: {e}")
        return None


def _score_to_category(score: float) -> RiskCategory:
    if score >= 0.75:
        return RiskCategory.CRITICAL
    elif score >= 0.5:
        return RiskCategory.HIGH
    elif score >= 0.25:
        return RiskCategory.MEDIUM
    else:
        return RiskCategory.LOW


def predict_student(student_id: int, db: Session) -> Optional[Dict[str, Any]]:
    """Run prediction for a single student and save to DB."""
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        return None

    model, scaler = _load_model()
    features = _build_feature_vector(student, db)
    if features is None:
        return None

    if model is None:
        # No trained model — use heuristic fallback
        risk_score = _heuristic_risk(features)
        shap_values = {}
        top_factors = _heuristic_factors(features)
    else:
        feature_cols = list(features.keys())
        X = pd.DataFrame([features])[feature_cols]
        if scaler:
            X_scaled = scaler.transform(X)
        else:
            X_scaled = X.values

        risk_score = float(model.predict_proba(X_scaled)[0][1])

        # SHAP
        try:
            import shap
            explainer = shap.TreeExplainer(model)
            shap_vals = explainer.shap_values(X_scaled)
            if isinstance(shap_vals, list):
                sv = shap_vals[1][0]
            else:
                sv = shap_vals[0]
            shap_values = {col: float(sv[i]) for i, col in enumerate(feature_cols)}
            sorted_factors = sorted(shap_values.items(), key=lambda x: abs(x[1]), reverse=True)
            top_factors = [{"factor": k, "impact": round(v, 4)} for k, v in sorted_factors[:6]]
        except Exception:
            shap_values = {}
            top_factors = _heuristic_factors(features)

    category = _score_to_category(risk_score)

    # Save prediction
    pred = RiskPrediction(
        student_id=student.id,
        risk_score=risk_score,
        risk_category=category,
        features=features,
        shap_values=shap_values,
        top_factors=top_factors,
        model_version="1.0.0",
        predicted_at=datetime.utcnow(),
    )
    db.add(pred)

    # Update student engagement score
    if features.get("avg_weekly_clicks", 0) > 0:
        eng = min(100, (features["avg_weekly_clicks"] / 200) * 100)
        student.engagement_score = round(eng, 1)

    db.commit()
    db.refresh(pred)

    return {
        "student_id": student_id,
        "risk_score": risk_score,
        "risk_category": category.value,
        "top_factors": top_factors,
        "features": features,
    }


def batch_predict(db: Session, limit: int = 500) -> int:
    """Re-score all active students. Returns count of students scored."""
    students = db.query(Student).filter(
        Student.current_status == "Active"
    ).limit(limit).all()

    count = 0
    for student in students:
        try:
            result = predict_student(student.id, db)
            if result:
                count += 1
        except Exception as e:
            log.error(f"Batch predict error for student {student.id}: {e}")
            continue

    log.info(f"Batch prediction complete: {count} students scored")
    return count


def _heuristic_risk(features: Dict[str, Any]) -> float:
    """Simple rule-based risk score when no model exists."""
    score = 0.0
    if features["avg_score"] < 40:
        score += 0.35
    elif features["avg_score"] < 60:
        score += 0.20

    if features["avg_weekly_clicks"] < 20:
        score += 0.25
    elif features["avg_weekly_clicks"] < 50:
        score += 0.10

    if features["missing_assessments"] > 2:
        score += 0.20

    if features["num_of_prev_attempts"] > 1:
        score += 0.10

    if features["imd_band_enc"] < 3:
        score += 0.10

    return min(1.0, score + np.random.uniform(-0.05, 0.05))


def _heuristic_factors(features: Dict[str, Any]) -> List[Dict]:
    factors = [
        {"factor": "avg_score", "impact": round(-0.3 + features["avg_score"] / 100 * 0.3, 3)},
        {"factor": "avg_weekly_clicks", "impact": round(-0.25 + features["avg_weekly_clicks"] / 300 * 0.25, 3)},
        {"factor": "missing_assessments", "impact": round(features["missing_assessments"] * 0.05, 3)},
        {"factor": "num_of_prev_attempts", "impact": round(features["num_of_prev_attempts"] * 0.08, 3)},
        {"factor": "engagement_score", "impact": round(features["engagement_score"] / 100 * -0.2, 3)},
    ]
    return factors
