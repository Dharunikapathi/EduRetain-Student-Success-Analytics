import time
from datetime import datetime
from sqlalchemy.orm import Session
from app.db.models import Student, RiskPrediction, ModelTrainingRun
from app.ml.feature_engineering import engineer_features, FEATURE_COLUMNS
from app.ml.model import train_model, predict_risk, get_model_version
from app.ml.explainability import compute_shap_values, get_top_factors
from app.core.logging import log
import pandas as pd


def run_training_pipeline(db: Session) -> dict:
    """Full training pipeline: engineer features -> train -> save metrics."""
    # Create training run record
    run = ModelTrainingRun(status="running")
    db.add(run)
    db.commit()
    db.refresh(run)

    try:
        log.info("Engineering features for all students...")
        df = engineer_features(db)

        if df.empty:
            raise ValueError("No student data available for training")

        log.info(f"Training model on {len(df)} students...")
        metrics = train_model(df)

        # Update training run
        run.status = "completed"
        run.accuracy = metrics["accuracy"]
        run.precision = metrics["precision"]
        run.recall = metrics["recall"]
        run.f1_score = metrics["f1_score"]
        run.confusion_matrix = metrics["confusion_matrix"]
        run.feature_importance = metrics["feature_importance"]
        run.num_students = metrics["num_students"]
        run.training_time_seconds = metrics["training_time_seconds"]
        run.model_version = metrics["model_version"]
        run.completed_at = datetime.utcnow()
        
        # Notify admins that model has been retrained
        from app.db.models import Notification, User
        admins = db.query(User).filter(User.role == "admin").all()
        for admin in admins:
            db.add(Notification(
                user_id=admin.id,
                title="Model Retrained",
                message=f"Model version {run.model_version} retrained successfully. F1-Score: {run.f1_score:.2f}.",
                notification_type="model_retrained",
                is_read=False
            ))
        db.commit()

        # Run predictions for all students
        log.info("Generating predictions for all students...")
        run_prediction_pipeline(db, df)

        metrics["status"] = "success"
        metrics["message"] = f"Model trained successfully on {metrics['num_students']} students"
        return metrics

    except Exception as e:
        run.status = "failed"
        run.error_message = str(e)
        run.completed_at = datetime.utcnow()
        db.commit()
        log.error(f"Training failed: {e}")
        raise


def run_prediction_pipeline(db: Session, df: pd.DataFrame = None) -> int:
    """Generate and store predictions for all students."""
    if df is None:
        df = engineer_features(db)

    if df.empty:
        return 0

    df_with_predictions = predict_risk(df)
    model_version = get_model_version()

    # Compute SHAP values
    try:
        shap_map = compute_shap_values(df_with_predictions)
    except Exception as e:
        log.warning(f"SHAP computation failed, skipping: {e}")
        shap_map = {}

    count = 0
    for i, row in df_with_predictions.iterrows():
        student_db_id = int(row["student_db_id"])

        # Get SHAP values for this student
        shap_contributions = shap_map.get(i, [])
        top_factors = get_top_factors(shap_contributions, top_n=6)

        # Build features dict
        features = {col: float(row.get(col, 0)) for col in FEATURE_COLUMNS}

        # Upsert prediction
        existing = db.query(RiskPrediction).filter(
            RiskPrediction.student_id == student_db_id
        ).order_by(RiskPrediction.predicted_at.desc()).first()

        prediction = RiskPrediction(
            student_id=student_db_id,
            risk_score=float(row["risk_score"]),
            risk_category=row["risk_category"],
            features=features,
            shap_values={c["feature"]: c["shap_value"] for c in shap_contributions},
            top_factors=top_factors,
            model_version=model_version,
        )
        db.add(prediction)

        # Update student engagement score
        engagement = _compute_engagement_score(row)
        student = db.query(Student).filter(Student.id == student_db_id).first()
        if student:
            student.engagement_score = engagement
        count += 1

        if count % 100 == 0:
            db.flush()
            log.info(f"Processed {count} predictions...")

    db.commit()
    log.info(f"Generated {count} predictions")
    return count


def _compute_engagement_score(row) -> float:
    """Compute a 0-100 engagement score for a student."""
    score = 50.0  # base

    # Activity contribution (40%)
    max_clicks = 5000
    click_score = min(float(row.get("total_clicks", 0)) / max_clicks, 1.0) * 40
    score = click_score

    # Assessment contribution (40%)
    avg_score = float(row.get("avg_score", 0))
    submission_rate = float(row.get("submission_rate", 0))
    assessment_score = (avg_score / 100 * 0.6 + submission_rate * 0.4) * 40
    score += assessment_score

    # Consistency (20%)
    active_weeks = float(row.get("active_weeks", 0))
    total_weeks = max(float(row.get("total_weeks", 1)), 1)
    consistency = (active_weeks / total_weeks) * 20
    score += consistency

    return min(max(round(score, 1), 0), 100)


def get_latest_training_run(db: Session) -> ModelTrainingRun:
    return db.query(ModelTrainingRun).order_by(
        ModelTrainingRun.started_at.desc()
    ).first()
