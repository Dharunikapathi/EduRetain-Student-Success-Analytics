from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import desc
from typing import Optional
from datetime import datetime
from app.db.database import get_db
from app.db.models import Intervention, Student, User, Notification
from app.core.security import get_current_active_user

router = APIRouter(prefix="/interventions", tags=["Interventions"])


@router.get("")
async def list_interventions(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    student_id: Optional[int] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    query = db.query(Intervention).options(
        joinedload(Intervention.student),
        joinedload(Intervention.advisor)
    )

    if student_id:
        query = query.filter(Intervention.student_id == student_id)
    if status:
        query = query.filter(Intervention.status == status)

    total = query.count()
    items = query.order_by(desc(Intervention.created_at)).offset(
        (page - 1) * page_size
    ).limit(page_size).all()

    return {
        "items": [_intervention_to_dict(i) for i in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": (total + page_size - 1) // page_size,
    }


@router.post("")
async def create_intervention(
    student_id: int,
    intervention_type: str,
    notes: Optional[str] = None,
    scheduled_at: Optional[str] = None,
    risk_score_before: Optional[float] = None,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    scheduled = None
    if scheduled_at:
        try:
            scheduled = datetime.fromisoformat(scheduled_at)
        except ValueError:
            pass

    intervention = Intervention(
        student_id=student_id,
        advisor_id=current_user.id,
        intervention_type=intervention_type,
        notes=notes,
        status="scheduled",
        risk_score_before=risk_score_before,
        scheduled_at=scheduled,
    )
    db.add(intervention)
    db.commit()
    db.refresh(intervention)

    return _intervention_to_dict(intervention)


@router.patch("/{intervention_id}")
async def update_intervention(
    intervention_id: int,
    notes: Optional[str] = None,
    status: Optional[str] = None,
    risk_score_after: Optional[float] = None,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    intervention = db.query(Intervention).options(
        joinedload(Intervention.student),
        joinedload(Intervention.advisor)
    ).filter(
        Intervention.id == intervention_id
    ).first()
    if not intervention:
        raise HTTPException(status_code=404, detail="Intervention not found")

    if notes is not None:
        intervention.notes = notes
    if status is not None:
        old_status = intervention.status
        intervention.status = status
        if status == "completed":
            intervention.completed_at = datetime.utcnow()
            # Send notifications if marked completed
            if old_status != "completed":
                # Notify tutor (advisor)
                db.add(Notification(
                    user_id=intervention.advisor_id,
                    title="Intervention Completed",
                    message=f"Intervention of type '{intervention.intervention_type}' for student {intervention.student.name if intervention.student else 'unknown'} has been completed.",
                    notification_type="intervention_completed",
                    is_read=False
                ))
                # Notify student
                if intervention.student:
                    student_user = db.query(User).filter(User.student_profile_id == intervention.student.id).first()
                    if student_user:
                        db.add(Notification(
                            user_id=student_user.id,
                            title="Intervention Logged",
                            message=f"A support intervention '{intervention.intervention_type}' has been completed by advisor {intervention.advisor.name if intervention.advisor else 'your tutor'}.",
                            notification_type="intervention_completed",
                            is_read=False
                        ))
    if risk_score_after is not None:
        intervention.risk_score_after = risk_score_after

    db.commit()
    return _intervention_to_dict(intervention)


@router.delete("/{intervention_id}")
async def delete_intervention(
    intervention_id: int,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    intervention = db.query(Intervention).filter(
        Intervention.id == intervention_id
    ).first()
    if not intervention:
        raise HTTPException(status_code=404, detail="Intervention not found")

    db.delete(intervention)
    db.commit()
    return {"message": "Intervention deleted"}


def _intervention_to_dict(i: Intervention) -> dict:
    return {
        "id": i.id,
        "student_id": i.student_id,
        "student_name": i.student.name if i.student else None,
        "advisor_id": i.advisor_id,
        "advisor_name": i.advisor.name if i.advisor else None,
        "intervention_type": i.intervention_type,
        "notes": i.notes,
        "status": i.status,
        "risk_score_before": i.risk_score_before,
        "risk_score_after": i.risk_score_after,
        "scheduled_at": i.scheduled_at.isoformat() if i.scheduled_at else None,
        "completed_at": i.completed_at.isoformat() if i.completed_at else None,
        "created_at": i.created_at.isoformat() if i.created_at else None,
    }
