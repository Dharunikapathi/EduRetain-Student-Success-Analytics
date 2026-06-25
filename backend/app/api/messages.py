from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_, and_, desc
from typing import List, Optional
from app.db.database import get_db
from app.db.models import Message, User, Student
from app.core.security import get_current_active_user
from app.schemas.schemas import MessageCreate, MessageResponse

router = APIRouter(prefix="/messages", tags=["Messaging"])


@router.get("", response_model=List[MessageResponse])
async def get_messages(
    contact_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """Fetch conversation history between the logged-in user and a contact."""
    messages = db.query(Message).options(
        joinedload(Message.sender),
        joinedload(Message.receiver)
    ).filter(
        or_(
            and_(Message.sender_id == current_user.id, Message.receiver_id == contact_id),
            and_(Message.sender_id == contact_id, Message.receiver_id == current_user.id)
        )
    ).order_by(Message.created_at).all()

    result = []
    for m in messages:
        result.append(MessageResponse(
            id=m.id,
            sender_id=m.sender_id,
            sender_name=m.sender.name if m.sender else f"User #{m.sender_id}",
            receiver_id=m.receiver_id,
            receiver_name=m.receiver.name if m.receiver else f"User #{m.receiver_id}",
            content=m.content,
            is_read=m.is_read,
            created_at=m.created_at
        ))
    return result


@router.post("", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
async def send_message(
    payload: MessageCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """Send a new message to a contact."""
    receiver = db.query(User).filter(User.id == payload.receiver_id).first()
    if not receiver:
        raise HTTPException(status_code=404, detail="Recipient user not found")

    message = Message(
        sender_id=current_user.id,
        receiver_id=payload.receiver_id,
        content=payload.content,
        is_read=False
    )
    db.add(message)
    db.commit()
    db.refresh(message)

    return MessageResponse(
        id=message.id,
        sender_id=message.sender_id,
        sender_name=current_user.name,
        receiver_id=message.receiver_id,
        receiver_name=receiver.name,
        content=message.content,
        is_read=message.is_read,
        created_at=message.created_at
    )


@router.get("/contacts")
async def get_contacts(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """List contact users (tutors see students/admins, students see assigned tutors/admins)."""
    # If the user is a student, their contact is primarily their advisor/tutor
    contacts = []

    if current_user.role.value == "student" if hasattr(current_user.role, 'value') else current_user.role == "student":
        # Find advisor of this student profile
        student_profile = db.query(Student).filter(Student.id == current_user.student_profile_id).first()
        if student_profile and student_profile.advisor_id:
            advisor_user = db.query(User).filter(User.id == student_profile.advisor_id).first()
            if advisor_user:
                contacts.append({
                    "id": advisor_user.id,
                    "name": advisor_user.name,
                    "email": advisor_user.email,
                    "role": "tutor"
                })
        # Add admin as fallback contact
        admins = db.query(User).filter(User.role == "admin").all()
        for admin in admins:
            if admin.id != current_user.id:
                contacts.append({
                    "id": admin.id,
                    "name": admin.name,
                    "email": admin.email,
                    "role": "admin"
                })
    else:
        # User is a tutor or admin. Tutors see their assigned students, plus admins.
        # Admins see everyone.
        if current_user.role.value == "admin" if hasattr(current_user.role, 'value') else current_user.role == "admin":
            all_users = db.query(User).filter(User.id != current_user.id).all()
            for u in all_users:
                contacts.append({
                    "id": u.id,
                    "name": u.name,
                    "email": u.email,
                    "role": u.role.value if hasattr(u.role, 'value') else str(u.role)
                })
        else:
            # Tutor: fetch their students and admins
            students = db.query(Student).filter(Student.advisor_id == current_user.id).all()
            student_profile_ids = [s.id for s in students]
            student_users = db.query(User).filter(User.student_profile_id.in_(student_profile_ids)).all() if student_profile_ids else []
            for u in student_users:
                contacts.append({
                    "id": u.id,
                    "name": u.name,
                    "email": u.email,
                    "role": "student"
                })

            admins = db.query(User).filter(User.role == "admin").all()
            for admin in admins:
                contacts.append({
                    "id": admin.id,
                    "name": admin.name,
                    "email": admin.email,
                    "role": "admin"
                })

    # Return unique contact entries
    seen = set()
    unique_contacts = []
    for c in contacts:
        if c["id"] not in seen:
            seen.add(c["id"])
            unique_contacts.append(c)

    return unique_contacts


@router.patch("/read")
async def mark_messages_read(
    sender_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """Mark all messages from sender_id to current_user as read."""
    db.query(Message).filter(
        Message.sender_id == sender_id,
        Message.receiver_id == current_user.id,
        Message.is_read == False
    ).update({"is_read": True})
    db.commit()
    return {"message": "Messages marked as read"}
