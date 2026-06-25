from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import desc
from typing import Optional
from app.db.database import get_db
from app.db.models import Alert, Student
from app.core.security import get_current_active_user

router = APIRouter(prefix="/alerts", tags=["Alerts"])


@router.get("")
async def list_alerts(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    severity: Optional[str] = None,
    is_read: Optional[bool] = None,
    is_resolved: Optional[bool] = None,
    student_id: Optional[int] = None,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    query = db.query(Alert).options(joinedload(Alert.student))

    if severity:
        query = query.filter(Alert.severity == severity)
    if is_read is not None:
        query = query.filter(Alert.is_read == is_read)
    if is_resolved is not None:
        query = query.filter(Alert.is_resolved == is_resolved)
    if student_id:
        query = query.filter(Alert.student_id == student_id)

    total = query.count()
    alerts = query.order_by(desc(Alert.created_at)).offset(
        (page - 1) * page_size
    ).limit(page_size).all()

    return {
        "items": [_alert_to_dict(a) for a in alerts],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": (total + page_size - 1) // page_size,
        "unread_count": db.query(Alert).filter(
            Alert.is_read == False, Alert.is_resolved == False
        ).count(),
    }


@router.patch("/{alert_id}")
async def update_alert(
    alert_id: int,
    is_read: Optional[bool] = None,
    is_resolved: Optional[bool] = None,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    if is_read is not None:
        alert.is_read = is_read
    if is_resolved is not None:
        from datetime import datetime
        alert.is_resolved = is_resolved
        if is_resolved:
            alert.resolved_at = datetime.utcnow()

    db.commit()
    return _alert_to_dict(alert)


@router.post("/mark-all-read")
async def mark_all_read(
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    db.query(Alert).filter(Alert.is_read == False).update({"is_read": True})
    db.commit()
    return {"message": "All alerts marked as read"}


def _alert_to_dict(alert: Alert) -> dict:
    return {
        "id": alert.id,
        "student_id": alert.student_id,
        "student_name": alert.student.name if alert.student else None,
        "alert_type": alert.alert_type,
        "severity": alert.severity,
        "message": alert.message,
        "details": alert.details,
        "is_read": alert.is_read,
        "is_resolved": alert.is_resolved,
        "created_at": alert.created_at.isoformat() if alert.created_at else None,
        "resolved_at": alert.resolved_at.isoformat() if alert.resolved_at else None,
    }
