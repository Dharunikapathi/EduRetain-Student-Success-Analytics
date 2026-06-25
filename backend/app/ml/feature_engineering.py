import pandas as pd
import numpy as np
from sqlalchemy.orm import Session
from app.db.models import (
    Student, WeeklyActivity, StudentAssessment, Assessment,
    StudentActivity, Course
)
from app.core.logging import log
from typing import Optional


def engineer_features(db: Session, student_ids: Optional[list] = None) -> pd.DataFrame:
    """
    Extract and engineer features from database for ML training/prediction.
    Returns a DataFrame with one row per student.
    """
    log.info("Starting feature engineering...")

    # Query students
    query = db.query(Student)
    if student_ids:
        query = query.filter(Student.id.in_(student_ids))
    students = query.all()

    if not students:
        log.warning("No students found for feature engineering")
        return pd.DataFrame()

    student_data = []

    for student in students:
        features = _extract_student_features(db, student)
        student_data.append(features)

    df = pd.DataFrame(student_data)
    log.info(f"Feature engineering complete: {len(df)} students, {len(df.columns)} features")
    return df


def _extract_student_features(db: Session, student: Student) -> dict:
    """Extract all features for a single student."""
    student_db_id = student.id

    # ── ASSESSMENT FEATURES ──────────────────────────
    assessments = db.query(StudentAssessment).filter(
        StudentAssessment.student_id == student_db_id
    ).all()

    scores = [a.score for a in assessments if a.score is not None]
    submitted = [a for a in assessments if a.date_submitted is not None]
    assessment_count = len(assessments)

    avg_score = np.mean(scores) if scores else 0.0
    min_score = min(scores) if scores else 0.0
    max_score = max(scores) if scores else 0.0
    std_score = np.std(scores) if len(scores) > 1 else 0.0
    last_score = scores[-1] if scores else 0.0
    submission_rate = len(submitted) / assessment_count if assessment_count > 0 else 0.0
    failed_assessments = sum(1 for s in scores if s < 40)
    passed_assessments = sum(1 for s in scores if s >= 40)

    # ── VLE ACTIVITY FEATURES ────────────────────────
    activities = db.query(StudentActivity).filter(
        StudentActivity.student_id == student_db_id
    ).all()

    total_clicks = sum(a.clicks for a in activities)
    unique_days = len(set(a.date for a in activities))
    activity_count = len(activities)
    avg_clicks_per_day = total_clicks / unique_days if unique_days > 0 else 0.0

    # ── WEEKLY ACTIVITY FEATURES ─────────────────────
    weekly = db.query(WeeklyActivity).filter(
        WeeklyActivity.student_id == student_db_id
    ).order_by(WeeklyActivity.week).all()

    total_weeks = len(weekly)
    active_weeks = sum(1 for w in weekly if w.total_clicks > 0)
    total_weekly_clicks = sum(w.total_clicks for w in weekly)
    avg_weekly_clicks = total_weekly_clicks / total_weeks if total_weeks > 0 else 0.0
    avg_active_days = np.mean([w.active_days for w in weekly]) if weekly else 0.0
    total_logins = sum(w.login_count for w in weekly)
    login_frequency = total_logins / total_weeks if total_weeks > 0 else 0.0

    # ── ENGAGEMENT TREND ─────────────────────────────
    engagement_trend = 0.0
    if len(weekly) >= 3:
        weeks_arr = np.array([w.week for w in weekly])
        clicks_arr = np.array([w.total_clicks for w in weekly], dtype=float)
        if len(weeks_arr) > 1 and np.std(clicks_arr) > 0:
            slope = np.polyfit(weeks_arr, clicks_arr, 1)[0]
            engagement_trend = float(slope)

    # ── RECENCY FEATURES ─────────────────────────────
    days_since_last_activity = 0
    if activities:
        last_day = max(a.date for a in activities)
        # Use relative days (OULAD days are relative to course start)
        max_day = max(a.date for a in activities) if activities else 0
        days_since_last_activity = max_day - last_day

    # ── STUDENT DEMOGRAPHICS ─────────────────────────
    age_band_map = {"0-35": 0, "35-55": 1, "55<=": 2, "Unknown": 0}
    imd_band_map = {
        "0-10%": 0, "10-20": 1, "20-30%": 2, "30-40%": 3,
        "40-50%": 4, "50-60%": 5, "60-70%": 6, "70-80%": 7,
        "80-90%": 8, "90-100%": 9, "Unknown": 5
    }
    edu_map = {
        "No Formal quals": 0, "Lower Than A Level": 1, "A Level or Equivalent": 2,
        "HE Qualification": 3, "Post Graduate Qualification": 4
    }

    age_encoded = age_band_map.get(student.age_band or "Unknown", 0)
    imd_encoded = imd_band_map.get(student.imd_band or "Unknown", 5)
    edu_encoded = edu_map.get(student.highest_education or "No Formal quals", 0)
    disability_flag = 1 if student.disability == "Y" else 0
    gender_flag = 1 if student.gender == "M" else 0

    # ── TARGET VARIABLE ──────────────────────────────
    result_map = {
        "Pass": 0, "Distinction": 0,
        "Fail": 2, "Withdrawn": 3,
        None: -1  # Unknown
    }
    target = result_map.get(student.final_result, -1)

    return {
        # Identifiers
        "student_db_id": student_db_id,
        "student_id": student.student_id,
        "final_result": student.final_result,
        "target": target,

        # Assessment features
        "avg_score": avg_score,
        "min_score": min_score,
        "max_score": max_score,
        "std_score": std_score,
        "last_score": last_score,
        "submission_rate": submission_rate,
        "assessment_count": assessment_count,
        "failed_assessments": failed_assessments,
        "passed_assessments": passed_assessments,

        # VLE features
        "total_clicks": total_clicks,
        "unique_active_days": unique_days,
        "activity_count": activity_count,
        "avg_clicks_per_day": avg_clicks_per_day,

        # Weekly features
        "active_weeks": active_weeks,
        "total_weeks": total_weeks,
        "avg_weekly_clicks": avg_weekly_clicks,
        "avg_active_days_per_week": avg_active_days,
        "total_logins": total_logins,
        "login_frequency": login_frequency,
        "engagement_trend": engagement_trend,

        # Recency
        "days_since_last_activity": days_since_last_activity,

        # Demographics
        "age_band_encoded": age_encoded,
        "imd_band_encoded": imd_encoded,
        "education_encoded": edu_encoded,
        "disability_flag": disability_flag,
        "gender_flag": gender_flag,
        "num_prev_attempts": student.num_of_prev_attempts or 0,
        "studied_credits": student.studied_credits or 0,
    }


FEATURE_COLUMNS = [
    "avg_score", "min_score", "max_score", "std_score", "last_score",
    "submission_rate", "assessment_count", "failed_assessments", "passed_assessments",
    "total_clicks", "unique_active_days", "activity_count", "avg_clicks_per_day",
    "active_weeks", "total_weeks", "avg_weekly_clicks", "avg_active_days_per_week",
    "total_logins", "login_frequency", "engagement_trend", "days_since_last_activity",
    "age_band_encoded", "imd_band_encoded", "education_encoded",
    "disability_flag", "gender_flag", "num_prev_attempts", "studied_credits"
]

FEATURE_DISPLAY_NAMES = {
    "avg_score": "Average Assessment Score",
    "min_score": "Minimum Assessment Score",
    "last_score": "Most Recent Assessment Score",
    "std_score": "Score Consistency",
    "submission_rate": "Assessment Submission Rate",
    "failed_assessments": "Failed Assessments",
    "total_clicks": "Total LMS Clicks",
    "avg_weekly_clicks": "Average Weekly LMS Activity",
    "active_weeks": "Active Weeks",
    "login_frequency": "Login Frequency",
    "engagement_trend": "Engagement Trend (Slope)",
    "avg_active_days_per_week": "Active Days Per Week",
    "unique_active_days": "Total Active Days",
    "days_since_last_activity": "Days Since Last Activity",
    "num_prev_attempts": "Previous Course Attempts",
    "imd_band_encoded": "Socioeconomic Index",
    "education_encoded": "Education Level",
}
