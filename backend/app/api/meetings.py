from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import desc
from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel
from app.db.database import get_db
from app.db.models import Meeting, Student, User, Notification
from app.core.security import get_current_active_user
from app.schemas.schemas import MeetingCreate, MeetingResponse

router = APIRouter(prefix="/meetings", tags=["Meetings Management"])


class MeetingUpdate(BaseModel):
    notes: Optional[str] = None
    status: Optional[str] = None


@router.get("", response_model=List[MeetingResponse])
async def list_meetings(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """List meetings for the logged-in user based on their role."""
    query = db.query(Meeting).options(
        joinedload(Meeting.student),
        joinedload(Meeting.advisor)
    )

    if current_user.role.value == "student" if hasattr(current_user.role, 'value') else current_user.role == "student":
        if not current_user.student_profile_id:
            return []
        query = query.filter(Meeting.student_id == current_user.student_profile_id)
    elif current_user.role.value == "admin" if hasattr(current_user.role, 'value') else current_user.role == "admin":
        pass  # Admins can view all meetings
    else:
        # Tutors / Advisors
        query = query.filter(Meeting.tutor_id == current_user.id)

    meetings = query.order_by(desc(Meeting.scheduled_at)).all()

    result = []
    for m in meetings:
        result.append(MeetingResponse(
            id=m.id,
            student_id=m.student_id,
            student_name=m.student.name if m.student else f"Student #{m.student_id}",
            tutor_id=m.tutor_id,
            tutor_name=m.advisor.name if m.advisor else f"Tutor #{m.tutor_id}",
            title=m.title,
            notes=m.notes,
            scheduled_at=m.scheduled_at,
            status=m.status.value if hasattr(m.status, 'value') else str(m.status),
            created_at=m.created_at
        ))
    return result


@router.post("", response_model=MeetingResponse, status_code=status.HTTP_201_CREATED)
async def schedule_meeting(
    payload: MeetingCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """Schedule a new counseling meeting and notify both student and tutor."""
    # Check student
    student = db.query(Student).filter(Student.id == payload.student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    # Check tutor
    tutor = db.query(User).filter(User.id == payload.tutor_id).first()
    if not tutor:
        raise HTTPException(status_code=404, detail="Tutor user not found")

    meeting = Meeting(
        student_id=payload.student_id,
        tutor_id=payload.tutor_id,
        title=payload.title,
        notes=payload.notes,
        scheduled_at=payload.scheduled_at,
        status="scheduled"
    )
    db.add(meeting)
    db.commit()
    db.refresh(meeting)

    # Notify student
    student_user = db.query(User).filter(User.student_profile_id == student.id).first()
    if student_user:
        notif_student = Notification(
            user_id=student_user.id,
            title="Tutor Meeting Scheduled",
            message=f"A counselling meeting '{payload.title}' has been scheduled with {tutor.name} on {payload.scheduled_at.strftime('%Y-%m-%d %H:%M')}.",
            notification_type="meeting_scheduled",
            is_read=False
        )
        db.add(notif_student)

    # Notify tutor
    notif_tutor = Notification(
        user_id=tutor.id,
        title="Tutor Meeting Scheduled",
        message=f"A counselling meeting '{payload.title}' has been scheduled with student {student.name} on {payload.scheduled_at.strftime('%Y-%m-%d %H:%M')}.",
        notification_type="meeting_scheduled",
        is_read=False
    )
    db.add(notif_tutor)
    db.commit()

    return MeetingResponse(
        id=meeting.id,
        student_id=meeting.student_id,
        student_name=student.name,
        tutor_id=meeting.tutor_id,
        tutor_name=tutor.name,
        title=meeting.title,
        notes=meeting.notes,
        scheduled_at=meeting.scheduled_at,
        status="scheduled",
        created_at=meeting.created_at
    )


@router.patch("/{meeting_id}", response_model=MeetingResponse)
async def update_meeting(
    meeting_id: int,
    payload: MeetingUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """Update meeting notes or completion status."""
    meeting = db.query(Meeting).options(
        joinedload(Meeting.student),
        joinedload(Meeting.advisor)
    ).filter(Meeting.id == meeting_id).first()

    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    if payload.notes is not None:
        meeting.notes = payload.notes
    if payload.status is not None:
        meeting.status = payload.status

    db.commit()
    db.refresh(meeting)

    return MeetingResponse(
        id=meeting.id,
        student_id=meeting.student_id,
        student_name=meeting.student.name if meeting.student else f"Student #{meeting.student_id}",
        tutor_id=meeting.tutor_id,
        tutor_name=meeting.advisor.name if meeting.advisor else f"Tutor #{meeting.tutor_id}",
        title=meeting.title,
        notes=meeting.notes,
        scheduled_at=meeting.scheduled_at,
        status=meeting.status.value if hasattr(meeting.status, 'value') else str(meeting.status),
        created_at=meeting.created_at
    )
