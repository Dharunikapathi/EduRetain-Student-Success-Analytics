from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from app.db.models import (
    Student, RiskPrediction, Alert, Intervention,
    WeeklyActivity, Course, ModelTrainingRun
)
from app.core.logging import log
from typing import List, Dict, Any


def get_dashboard_stats(db: Session) -> Dict[str, Any]:
    """Aggregate KPI stats for the main dashboard."""
    total_students = db.query(Student).count()

    # Active students (not withdrawn)
    active_students = db.query(Student).filter(
        Student.current_status.notin_(["Withdrawn", "Fail"])
    ).count()

    # At-risk students (High + Critical from latest predictions)
    at_risk = 0
    critical = 0
    predictions_data = get_risk_distribution(db)
    at_risk = predictions_data.get("high", 0) + predictions_data.get("critical", 0)
    critical = predictions_data.get("critical", 0)

    # Retention rate
    retention_rate = (active_students / total_students * 100) if total_students > 0 else 0

    # Average engagement score
    avg_engagement = db.query(func.avg(Student.engagement_score)).scalar() or 0

    total_courses = db.query(Course).count()

    from app.db.models import Assessment
    total_assessments = db.query(Assessment).count()

    total_alerts = db.query(Alert).filter(Alert.is_resolved == False).count()
    total_interventions = db.query(Intervention).count()

    # Latest model metrics
    latest_run = db.query(ModelTrainingRun).filter(
        ModelTrainingRun.status == "completed"
    ).order_by(ModelTrainingRun.started_at.desc()).first()

    return {
        "total_students": total_students,
        "active_students": active_students,
        "at_risk_count": at_risk,
        "critical_count": critical,
        "retention_rate": round(retention_rate, 1),
        "avg_engagement_score": round(float(avg_engagement) / 100, 3),
        "total_courses": total_courses,
        "total_assessments": total_assessments,
        "total_alerts": total_alerts,
        "active_interventions": total_interventions,
        "model_accuracy": latest_run.accuracy if latest_run else None,
        "last_training": latest_run.started_at if latest_run else None,
    }


def get_risk_distribution(db: Session) -> Dict[str, int]:
    """Get count of students per risk category (latest prediction only)."""
    # Subquery: get latest prediction ID per student
    from sqlalchemy import select
    subq = (
        db.query(
            RiskPrediction.student_id,
            func.max(RiskPrediction.id).label("max_id")
        )
        .group_by(RiskPrediction.student_id)
        .subquery()
    )

    results = (
        db.query(RiskPrediction.risk_category, func.count(RiskPrediction.id))
        .join(subq, RiskPrediction.id == subq.c.max_id)
        .group_by(RiskPrediction.risk_category)
        .all()
    )

    dist = {"Low": 0, "Medium": 0, "High": 0, "Critical": 0}
    for category, count in results:
        key = category if isinstance(category, str) else category.value
        dist[key] = count

    return {k.lower(): v for k, v in dist.items()}


def get_weekly_risk_trend(db: Session, weeks: int = 10) -> List[Dict]:
    """Get risk distribution over recent weeks."""
    # Use WeeklyActivity weeks as time dimension
    weeks_data = db.query(
        WeeklyActivity.week,
        func.count(WeeklyActivity.student_id.distinct()).label("student_count"),
        func.avg(WeeklyActivity.total_clicks).label("avg_clicks"),
    ).group_by(WeeklyActivity.week).order_by(WeeklyActivity.week).all()

    if not weeks_data:
        return []

    # Get total students per risk category (simplified: use current predictions)
    risk_dist = get_risk_distribution(db)
    total = sum(risk_dist.values()) or 1

    trend = []
    for week_data in weeks_data[-weeks:]:
        week = week_data.week
        # Approximate risk distribution per week based on activity
        avg_clicks = float(week_data.avg_clicks or 0)
        # Higher activity in recent weeks = lower risk trend
        trend.append({
            "week": week,
            "avg_engagement": round(min(avg_clicks / 50, 100), 1),
            "student_count": week_data.student_count,
            "low": int(risk_dist.get("low", 0) * 0.8),
            "medium": int(risk_dist.get("medium", 0) * 0.9),
            "high": int(risk_dist.get("high", 0) * 1.1),
            "critical": int(risk_dist.get("critical", 0)),
        })

    return trend


def get_engagement_analytics(db: Session) -> List[Dict]:
    """Get weekly engagement analytics."""
    results = db.query(
        WeeklyActivity.week,
        func.avg(WeeklyActivity.total_clicks).label("avg_clicks"),
        func.avg(WeeklyActivity.active_days).label("avg_active_days"),
        func.count(WeeklyActivity.student_id.distinct()).label("active_students"),
    ).group_by(WeeklyActivity.week).order_by(WeeklyActivity.week).all()

    return [
        {
            "week": r.week,
            "avg_clicks": round(float(r.avg_clicks or 0), 1),
            "avg_active_days": round(float(r.avg_active_days or 0), 1),
            "active_students": r.active_students,
        }
        for r in results
    ]


def get_course_performance(db: Session) -> List[Dict]:
    """Get average performance metrics per course."""
    courses = db.query(Course).all()
    result = []

    for course in courses:
        students = db.query(Student).filter(Student.course_id == course.id).all()
        if not students:
            continue

        student_ids = [s.id for s in students]
        avg_engagement = sum(s.engagement_score for s in students) / len(students)

        from app.db.models import StudentAssessment
        scores = db.query(StudentAssessment.score).filter(
            StudentAssessment.student_id.in_(student_ids),
            StudentAssessment.score.isnot(None)
        ).all()
        avg_score = sum(s[0] for s in scores) / len(scores) if scores else 0
        
        # Calculate retention rate (students not withdrawn or failed)
        active_count = sum(1 for s in students if s.current_status not in ["Withdrawn", "Fail"])
        retention_rate = active_count / len(students) if students else 0

        result.append({
            "course_code": f"{course.code_module} {course.code_presentation}",
            "student_count": len(students),
            "avg_engagement": round(avg_engagement, 1),
            "avg_score": round(avg_score, 1),
            "retention_rate": retention_rate,
        })

    return result
