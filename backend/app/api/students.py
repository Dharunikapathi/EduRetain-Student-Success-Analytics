from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, or_, desc
from typing import Optional
from app.db.database import get_db
from app.db.models import Student, RiskPrediction, Course, WeeklyActivity, StudentAssessment
from app.core.security import get_current_active_user

router = APIRouter(prefix="/students", tags=["Students"])


@router.get("")
async def list_students(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    risk_category: Optional[str] = None,
    course_code: Optional[str] = None,
    course_id: Optional[int] = None,
    advisor_id: Optional[int] = None,
    sort_by: str = "student_id",
    sort_dir: str = "asc",
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    query = db.query(Student).options(joinedload(Student.course))

    if search:
        query = query.filter(
            or_(
                Student.name.ilike(f"%{search}%"),
            )
        )

    if course_id:
        query = query.filter(Student.course_id == course_id)

    if advisor_id:
        query = query.filter(Student.advisor_id == advisor_id)

    if course_code:
        query = query.join(Course, Student.course_id == Course.id).filter(
            Course.code_module.ilike(f"%{course_code}%")
        )

    total = query.count()

    # Apply sort
    sort_col = getattr(Student, sort_by, Student.student_id)
    if sort_dir == "desc":
        query = query.order_by(desc(sort_col))
    else:
        query = query.order_by(sort_col)

    students = query.offset((page - 1) * page_size).limit(page_size).all()

    # Enrich with latest risk prediction
    result = []
    for student in students:
        pred = db.query(RiskPrediction).filter(
            RiskPrediction.student_id == student.id
        ).order_by(RiskPrediction.predicted_at.desc()).first()

        if risk_category and (not pred or pred.risk_category != risk_category):
            continue

        item = _student_to_dict(student, pred)
        result.append(item)

    return {
        "items": result,
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": (total + page_size - 1) // page_size,
    }


@router.get("/{student_id}")
async def get_student(
    student_id: int,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    student = db.query(Student).options(
        joinedload(Student.course)
    ).filter(Student.id == student_id).first()

    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    # Latest prediction
    pred = db.query(RiskPrediction).filter(
        RiskPrediction.student_id == student.id
    ).order_by(RiskPrediction.predicted_at.desc()).first()

    # Weekly activity
    weekly = db.query(WeeklyActivity).filter(
        WeeklyActivity.student_id == student.id
    ).order_by(WeeklyActivity.week).all()

    # Assessments
    from app.db.models import Assessment
    assessments = db.query(StudentAssessment).options(
        joinedload(StudentAssessment.assessment)
    ).filter(StudentAssessment.student_id == student.id).all()

    # Interventions
    from app.db.models import Intervention, User
    interventions = db.query(Intervention).options(
        joinedload(Intervention.advisor)
    ).filter(Intervention.student_id == student.id).order_by(
        Intervention.created_at.desc()
    ).all()

    # Meetings
    from app.db.models import Meeting
    meetings = db.query(Meeting).options(
        joinedload(Meeting.advisor)
    ).filter(Meeting.student_id == student.id).order_by(
        Meeting.scheduled_at.desc()
    ).all()

    # Peer group
    from app.db.models import PeerGroupMember, PeerGroup
    membership = db.query(PeerGroupMember).filter(
        PeerGroupMember.student_id == student.id
    ).first()
    peer_group = None
    if membership:
      pg = db.query(PeerGroup).filter(PeerGroup.id == membership.group_id).first()
      if pg:
        peer_group = {
            "id": pg.id,
            "name": pg.name,
            "avg_risk_score": pg.avg_risk_score,
            "member_count": db.query(PeerGroupMember).filter(
                PeerGroupMember.group_id == pg.id
            ).count()
        }

    return {
        **_student_to_dict(student, pred),
        "weekly_activity": [
            {
                "week": w.week,
                "total_clicks": w.total_clicks,
                "login_count": w.login_count,
                "active_days": w.active_days,
            } for w in weekly
        ],
        "recent_assessments": [
            {
                "id": sa.id,
                "assessment_id": sa.assessment_id,
                "type": sa.assessment.assessment_type if sa.assessment else None,
                "score": sa.score,
                "date_submitted": sa.date_submitted,
                "weight": sa.assessment.weight if sa.assessment else 0,
            } for sa in assessments
        ],
        "interventions": [
            {
                "id": i.id,
                "type": i.intervention_type,
                "status": i.status,
                "notes": i.notes,
                "advisor": i.advisor.name if i.advisor else None,
                "risk_before": i.risk_score_before,
                "risk_after": i.risk_score_after,
                "scheduled_at": i.scheduled_at.isoformat() if i.scheduled_at else None,
                "created_at": i.created_at.isoformat() if i.created_at else None,
            } for i in interventions
        ],
        "meetings": [
            {
                "id": m.id,
                "title": m.title,
                "notes": m.notes,
                "status": m.status,
                "scheduled_at": m.scheduled_at.isoformat() if m.scheduled_at else None,
                "tutor_name": m.advisor.name if m.advisor else None,
            } for m in meetings
        ],
        "peer_group": peer_group,
        "top_factors": pred.top_factors if pred else [],
        "shap_values": pred.shap_values if pred else {},
        "features": pred.features if pred else {},
    }


@router.get("/{student_id}/detail")
async def get_student_detail(
    student_id: int,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    """Alias for the full student detail view (used by frontend)."""
    return await get_student(student_id, db, _)


def _student_to_dict(student: Student, pred) -> dict:
    return {
        "id": student.id,
        "student_id": student.student_id,
        "name": student.name,
        "full_name": student.name,
        "email": f"{student.student_id}@university.edu",
        "gender": student.gender,
        "region": student.region,
        "age_band": student.age_band,
        "imd_band": student.imd_band,
        "highest_education": student.highest_education,
        "studied_credits": student.studied_credits,
        "num_of_prev_attempts": student.num_of_prev_attempts,
        "disability": student.disability,
        "final_result": student.final_result,
        "engagement_score": round(student.engagement_score, 1),
        "current_status": student.current_status,
        "course": {
            "id": student.course.id,
            "code_module": student.course.code_module,
            "code_presentation": student.course.code_presentation,
        } if student.course else None,
        "course_code": student.course.code_module if student.course else None,
        "latest_risk_score": round(pred.risk_score * 100, 1) if pred else None,
        "risk_score": pred.risk_score if pred else None,
        "latest_risk_category": pred.risk_category if pred else None,
        "risk_category": pred.risk_category if pred else None,
        "predicted_at": pred.predicted_at.isoformat() if pred else None,
        "top_factors": pred.top_factors if pred else [],
    }
