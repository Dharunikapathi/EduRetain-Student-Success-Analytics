"""
Intervention service — business logic for creating, updating, and tracking interventions.
"""
from datetime import datetime
from typing import Optional, List, Dict, Any
from sqlalchemy.orm import Session, joinedload

from app.db.models import Intervention, InterventionStatus, Student, RiskPrediction, Alert, AlertSeverity, User
from app.core.logging import log


def create_intervention(
    db: Session,
    student_id: int,
    advisor_id: int,
    intervention_type: str,
    notes: Optional[str] = None,
    scheduled_at: Optional[datetime] = None,
) -> Intervention:
    """Create a new intervention record."""
    # Get current risk score to record baseline
    pred = db.query(RiskPrediction).filter(
        RiskPrediction.student_id == student_id
    ).order_by(RiskPrediction.predicted_at.desc()).first()

    risk_before = pred.risk_score if pred else None

    intervention = Intervention(
        student_id=student_id,
        advisor_id=advisor_id,
        intervention_type=intervention_type,
        notes=notes,
        status=InterventionStatus.SCHEDULED,
        risk_score_before=risk_before,
        scheduled_at=scheduled_at or datetime.utcnow(),
    )
    db.add(intervention)
    db.commit()
    db.refresh(intervention)
    log.info(f"Created intervention {intervention.id} for student {student_id}")
    return intervention


def complete_intervention(
    db: Session,
    intervention_id: int,
    notes: Optional[str] = None,
    outcome_notes: Optional[str] = None,
) -> Optional[Intervention]:
    """Mark an intervention as completed and record the post-intervention risk score."""
    intervention = db.query(Intervention).filter(
        Intervention.id == intervention_id
    ).first()
    if not intervention:
        return None

    # Get current risk score for comparison
    pred = db.query(RiskPrediction).filter(
        RiskPrediction.student_id == intervention.student_id
    ).order_by(RiskPrediction.predicted_at.desc()).first()

    intervention.status = InterventionStatus.COMPLETED
    intervention.completed_at = datetime.utcnow()
    intervention.risk_score_after = pred.risk_score if pred else None
    if notes:
        intervention.notes = f"{intervention.notes or ''}\n\nOutcome: {notes}".strip()

    db.commit()
    db.refresh(intervention)
    return intervention


def cancel_intervention(db: Session, intervention_id: int) -> Optional[Intervention]:
    """Cancel a scheduled intervention."""
    intervention = db.query(Intervention).filter(
        Intervention.id == intervention_id
    ).first()
    if not intervention:
        return None
    intervention.status = InterventionStatus.CANCELLED
    db.commit()
    db.refresh(intervention)
    return intervention


def get_interventions(
    db: Session,
    page: int = 1,
    page_size: int = 20,
    status: Optional[str] = None,
    intervention_type: Optional[str] = None,
    student_id: Optional[int] = None,
) -> Dict[str, Any]:
    """List interventions with filters."""
    query = db.query(Intervention).options(
        joinedload(Intervention.student),
        joinedload(Intervention.advisor),
    )

    if status:
        try:
            query = query.filter(Intervention.status == InterventionStatus(status))
        except ValueError:
            pass

    if intervention_type:
        query = query.filter(Intervention.intervention_type == intervention_type)

    if student_id:
        query = query.filter(Intervention.student_id == student_id)

    total = query.count()
    items = query.order_by(Intervention.created_at.desc()).offset(
        (page - 1) * page_size
    ).limit(page_size).all()

    return {
        "items": [_intervention_to_dict(i) for i in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": (total + page_size - 1) // page_size,
    }


def get_intervention_stats(db: Session) -> Dict[str, Any]:
    """Aggregated statistics for the interventions dashboard."""
    total = db.query(Intervention).count()
    scheduled = db.query(Intervention).filter(
        Intervention.status == InterventionStatus.SCHEDULED
    ).count()
    completed = db.query(Intervention).filter(
        Intervention.status == InterventionStatus.COMPLETED
    ).count()
    cancelled = db.query(Intervention).filter(
        Intervention.status == InterventionStatus.CANCELLED
    ).count()

    # Effectiveness: average risk reduction in completed interventions
    completed_interventions = db.query(Intervention).filter(
        Intervention.status == InterventionStatus.COMPLETED,
        Intervention.risk_score_before != None,
        Intervention.risk_score_after != None,
    ).all()

    risk_reductions = [
        i.risk_score_before - i.risk_score_after
        for i in completed_interventions
        if i.risk_score_before and i.risk_score_after
    ]
    avg_risk_reduction = round(
        sum(risk_reductions) / len(risk_reductions) * 100, 1
    ) if risk_reductions else 0.0

    return {
        "total": total,
        "scheduled": scheduled,
        "completed": completed,
        "cancelled": cancelled,
        "success_rate": round((completed / max(total, 1)) * 100, 1),
        "avg_risk_reduction_pct": avg_risk_reduction,
    }


def _intervention_to_dict(i: Intervention) -> Dict[str, Any]:
    student = i.student
    advisor = i.advisor
    return {
        "id": i.id,
        "student_id": i.student_id,
        "student_name": student.name if student else None,
        "student_code": student.student_id if student else None,
        "advisor_id": i.advisor_id,
        "advisor_name": advisor.name if advisor else None,
        "intervention_type": i.intervention_type,
        "notes": i.notes,
        "status": i.status.value if i.status else None,
        "risk_score_before": round(i.risk_score_before * 100, 1) if i.risk_score_before else None,
        "risk_score_after": round(i.risk_score_after * 100, 1) if i.risk_score_after else None,
        "risk_delta": round((i.risk_score_before - i.risk_score_after) * 100, 1)
            if (i.risk_score_before and i.risk_score_after) else None,
        "scheduled_at": i.scheduled_at.isoformat() if i.scheduled_at else None,
        "completed_at": i.completed_at.isoformat() if i.completed_at else None,
        "created_at": i.created_at.isoformat() if i.created_at else None,
    }
