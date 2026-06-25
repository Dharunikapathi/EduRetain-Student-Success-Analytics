"""
Analytics API — Advanced cohort and engagement analytics endpoints.
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, text
from typing import Optional
from app.db.database import get_db
from app.db.models import (
    Student, RiskPrediction, Intervention, InterventionStatus,
    WeeklyActivity, StudentAssessment, Alert, Course
)
from app.core.security import get_current_active_user

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/risk-cohort")
async def risk_cohort_analysis(
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    """Breakdown of students by risk category with key metrics per cohort."""
    categories = ["Low", "Medium", "High", "Critical"]
    result = []

    for cat in categories:
        preds = db.query(RiskPrediction).filter(
            RiskPrediction.risk_category == cat
        ).all()

        student_ids = list({p.student_id for p in preds})
        count = len(student_ids)
        if count == 0:
            result.append({"category": cat, "count": 0, "avg_engagement": 0, "avg_score": 0})
            continue

        students = db.query(Student).filter(Student.id.in_(student_ids)).all()
        avg_eng = round(sum(s.engagement_score or 0 for s in students) / max(count, 1), 1)

        # Average assessment score for these students
        scores = db.query(StudentAssessment.score).filter(
            StudentAssessment.student_id.in_(student_ids),
            StudentAssessment.score != None
        ).all()
        avg_score = round(sum(s[0] for s in scores) / max(len(scores), 1), 1) if scores else 0.0

        result.append({
            "category": cat,
            "count": count,
            "avg_engagement": avg_eng,
            "avg_score": avg_score,
        })

    return result


@router.get("/intervention-effectiveness")
async def intervention_effectiveness(
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    """Average risk change per intervention type."""
    completed = db.query(Intervention).filter(
        Intervention.status == InterventionStatus.COMPLETED,
        Intervention.risk_score_before != None,
        Intervention.risk_score_after != None,
    ).all()

    by_type: dict = {}
    for iv in completed:
        t = iv.intervention_type
        if t not in by_type:
            by_type[t] = {"type": t, "count": 0, "total_reduction": 0.0}
        reduction = (iv.risk_score_before - iv.risk_score_after) * 100
        by_type[t]["count"] += 1
        by_type[t]["total_reduction"] += reduction

    result = []
    for t, v in by_type.items():
        result.append({
            "type": t,
            "count": v["count"],
            "avg_risk_reduction": round(v["total_reduction"] / max(v["count"], 1), 1),
        })

    return sorted(result, key=lambda x: -x["avg_risk_reduction"])


@router.get("/engagement-heatmap")
async def engagement_heatmap(
    course_id: Optional[int] = None,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    """Weekly engagement click totals aggregated across all students (or a course)."""
    query = db.query(
        WeeklyActivity.week,
        func.sum(WeeklyActivity.total_clicks).label("total_clicks"),
        func.avg(WeeklyActivity.total_clicks).label("avg_clicks"),
        func.count(WeeklyActivity.student_id.distinct()).label("active_students"),
    )

    if course_id:
        query = query.join(Student, WeeklyActivity.student_id == Student.id).filter(
            Student.course_id == course_id
        )

    rows = query.group_by(WeeklyActivity.week).order_by(WeeklyActivity.week).all()

    return [
        {
            "week": row.week,
            "total_clicks": int(row.total_clicks or 0),
            "avg_clicks": round(float(row.avg_clicks or 0), 1),
            "active_students": int(row.active_students or 0),
        }
        for row in rows
    ]


@router.get("/assessment-performance")
async def assessment_performance(
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    """Score distribution across all assessments."""
    rows = db.query(StudentAssessment.score).filter(
        StudentAssessment.score != None
    ).all()
    scores = [r[0] for r in rows if r[0] is not None]

    if not scores:
        return {"bins": [], "mean": 0, "median": 0, "std": 0}

    import statistics
    buckets = [0] * 10  # 0-10, 10-20, ... 90-100
    for s in scores:
        idx = min(int(s / 10), 9)
        buckets[idx] += 1

    return {
        "bins": [
            {"range": f"{i*10}-{(i+1)*10}", "count": c}
            for i, c in enumerate(buckets)
        ],
        "mean": round(statistics.mean(scores), 1),
        "median": round(statistics.median(scores), 1),
        "std": round(statistics.stdev(scores) if len(scores) > 1 else 0.0, 1),
        "total_submissions": len(scores),
    }


@router.get("/dropout-prediction-trend")
async def dropout_prediction_trend(
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    """Average risk score trend over prediction history (last 12 batches)."""
    # Get the last 12 distinct predicted_at timestamps
    subq = db.query(
        func.date(RiskPrediction.predicted_at).label("date"),
        func.avg(RiskPrediction.risk_score).label("avg_risk"),
        func.count(RiskPrediction.id).label("predictions"),
    ).group_by(
        func.date(RiskPrediction.predicted_at)
    ).order_by(
        func.date(RiskPrediction.predicted_at).desc()
    ).limit(12).all()

    return [
        {
            "date": str(row.date),
            "avg_risk_score": round(float(row.avg_risk) * 100, 1),
            "predictions": int(row.predictions),
        }
        for row in reversed(subq)
    ]


@router.get("/course-comparison")
async def course_comparison(
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    """Compare risk and engagement metrics across courses."""
    courses = db.query(Course).all()
    result = []

    for course in courses:
        students = db.query(Student).filter(Student.course_id == course.id).all()
        if not students:
            continue

        student_ids = [s.id for s in students]
        count = len(student_ids)
        avg_eng = round(sum(s.engagement_score or 0 for s in students) / count, 1)

        # Latest risk predictions
        latest_preds = []
        for sid in student_ids:
            p = db.query(RiskPrediction).filter(
                RiskPrediction.student_id == sid
            ).order_by(RiskPrediction.predicted_at.desc()).first()
            if p:
                latest_preds.append(p.risk_score)

        avg_risk = round(sum(latest_preds) / max(len(latest_preds), 1) * 100, 1) if latest_preds else 0.0
        high_risk = sum(1 for p in latest_preds if p >= 0.5)

        result.append({
            "course_id": course.id,
            "course_code": course.code_module,
            "presentation": course.code_presentation,
            "student_count": count,
            "avg_engagement": avg_eng,
            "avg_risk_score": avg_risk,
            "high_risk_count": high_risk,
            "high_risk_pct": round(high_risk / count * 100, 1),
        })

    return sorted(result, key=lambda x: -x["avg_risk_score"])
