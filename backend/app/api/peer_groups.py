from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session, joinedload
from app.db.database import get_db
from app.db.models import PeerGroup, PeerGroupMember, Student
from app.core.security import get_current_active_user, require_roles
from app.services.peer_group_service import generate_peer_groups
from typing import Optional

router = APIRouter(prefix="/peer-groups", tags=["Peer Groups"])


@router.get("")
async def list_peer_groups(
    course_id: Optional[int] = None,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    query = db.query(PeerGroup)
    if course_id:
        query = query.filter(PeerGroup.course_id == course_id)

    groups = query.all()
    result = []

    for group in groups:
        members = db.query(PeerGroupMember).options(
            joinedload(PeerGroupMember.student)
        ).filter(PeerGroupMember.group_id == group.id).all()

        result.append({
            "id": group.id,
            "name": group.name,
            "course_id": group.course_id,
            "avg_risk_score": group.avg_risk_score,
            "avg_engagement_score": group.avg_engagement_score,
            "member_count": len(members),
            "members": [
                {
                    "id": m.student.id,
                    "student_id": m.student.student_id,
                    "name": m.student.name,
                    "engagement_score": m.student.engagement_score,
                    "risk_category": _get_risk_cat(m.student, db),
                }
                for m in members if m.student
            ],
            "created_at": group.created_at.isoformat() if group.created_at else None,
        })

    return result


@router.post("/generate")
async def generate_groups(
    course_id: Optional[int] = None,
    group_size: int = Query(5, ge=2, le=10),
    db: Session = Depends(get_db),
    _=Depends(require_roles("admin", "advisor"))
):
    groups = generate_peer_groups(db, course_id=course_id, group_size=group_size)
    return {
        "message": f"Generated {len(groups)} peer groups",
        "group_count": len(groups),
    }


def _get_risk_cat(student: Student, db: Session) -> Optional[str]:
    from app.db.models import RiskPrediction
    pred = db.query(RiskPrediction).filter(
        RiskPrediction.student_id == student.id
    ).order_by(RiskPrediction.predicted_at.desc()).first()
    return pred.risk_category if pred else None
