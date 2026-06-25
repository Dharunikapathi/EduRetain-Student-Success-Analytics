from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, Text,
    ForeignKey, JSON, Enum as SAEnum, BigInteger
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.database import Base
import enum


class UserRole(str, enum.Enum):
    ADMIN = "admin"
    TUTOR = "tutor"
    ADVISOR = "advisor"
    STUDENT = "student"


class RiskCategory(str, enum.Enum):
    LOW = "Low"
    MEDIUM = "Medium"
    HIGH = "High"
    CRITICAL = "Critical"


class AlertSeverity(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class InterventionStatus(str, enum.Enum):
    SCHEDULED = "scheduled"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


# ─────────────────────────────────────────
# USERS
# ─────────────────────────────────────────
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    name = Column(String(255), nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(SAEnum(UserRole, native_enum=False), nullable=False, default=UserRole.ADVISOR)
    is_active = Column(Boolean, default=True)
    avatar_url = Column(String(500), nullable=True)
    last_login = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    student_profile_id = Column(Integer, ForeignKey("students.id"), nullable=True)

    interventions = relationship("Intervention", back_populates="advisor")
    audit_logs = relationship("AuditLog", back_populates="user")
    student_profile = relationship("Student", foreign_keys=[student_profile_id])
    meetings = relationship("Meeting", back_populates="advisor", foreign_keys="[Meeting.tutor_id]")
    messages_sent = relationship("Message", back_populates="sender", foreign_keys="[Message.sender_id]")
    messages_received = relationship("Message", back_populates="receiver", foreign_keys="[Message.receiver_id]")
    notifications = relationship("Notification", back_populates="user")


# ─────────────────────────────────────────
# COURSES
# ─────────────────────────────────────────
class Course(Base):
    __tablename__ = "courses"

    id = Column(Integer, primary_key=True, index=True)
    code_module = Column(String(50), nullable=False)
    code_presentation = Column(String(50), nullable=False)
    module_presentation_length = Column(Integer)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    students = relationship("Student", back_populates="course")
    assessments = relationship("Assessment", back_populates="course")
    peer_groups = relationship("PeerGroup", back_populates="course")


# ─────────────────────────────────────────
# STUDENTS
# ─────────────────────────────────────────
class Student(Base):
    __tablename__ = "students"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, unique=True, index=True, nullable=False)
    name = Column(String(255), nullable=True)
    gender = Column(String(10), nullable=True)
    region = Column(String(100), nullable=True)
    highest_education = Column(String(100), nullable=True)
    imd_band = Column(String(20), nullable=True)
    age_band = Column(String(20), nullable=True)
    num_of_prev_attempts = Column(Integer, default=0)
    studied_credits = Column(Integer, nullable=True)
    disability = Column(String(10), nullable=True)
    final_result = Column(String(20), nullable=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=True)
    engagement_score = Column(Float, default=0.0)
    current_status = Column(String(50), default="Active")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    advisor_id = Column(Integer, ForeignKey("users.id"), nullable=True)

    course = relationship("Course", back_populates="students")
    assessments = relationship("StudentAssessment", back_populates="student")
    activities = relationship("StudentActivity", back_populates="student")
    weekly_activities = relationship("WeeklyActivity", back_populates="student")
    risk_predictions = relationship("RiskPrediction", back_populates="student")
    alerts = relationship("Alert", back_populates="student")
    interventions = relationship("Intervention", back_populates="student")
    peer_group_memberships = relationship("PeerGroupMember", back_populates="student")
    advisor = relationship("User", foreign_keys=[advisor_id])
    meetings = relationship("Meeting", back_populates="student", foreign_keys="[Meeting.student_id]")


# ─────────────────────────────────────────
# ASSESSMENTS
# ─────────────────────────────────────────
class Assessment(Base):
    __tablename__ = "assessments"

    id = Column(Integer, primary_key=True, index=True)
    assessment_id = Column(Integer, unique=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=True)
    assessment_type = Column(String(20))
    date = Column(Integer, nullable=True)
    weight = Column(Float, default=0.0)

    course = relationship("Course", back_populates="assessments")
    student_assessments = relationship("StudentAssessment", back_populates="assessment")


class StudentAssessment(Base):
    __tablename__ = "student_assessments"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    assessment_id = Column(Integer, ForeignKey("assessments.id"))
    score = Column(Float, nullable=True)
    is_banked = Column(Boolean, default=False)
    date_submitted = Column(Integer, nullable=True)
    submitted_at = Column(DateTime(timezone=True), nullable=True)

    student = relationship("Student", back_populates="assessments")
    assessment = relationship("Assessment", back_populates="student_assessments")


# ─────────────────────────────────────────
# ACTIVITY
# ─────────────────────────────────────────
class StudentActivity(Base):
    __tablename__ = "student_activity"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    date = Column(Integer)
    activity_type = Column(String(100))
    clicks = Column(Integer, default=0)

    student = relationship("Student", back_populates="activities")


class WeeklyActivity(Base):
    __tablename__ = "weekly_activity"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    week = Column(Integer)
    total_clicks = Column(Integer, default=0)
    login_count = Column(Integer, default=0)
    active_days = Column(Integer, default=0)
    avg_session_clicks = Column(Float, default=0.0)

    student = relationship("Student", back_populates="weekly_activities")


# ─────────────────────────────────────────
# VLE RESOURCES
# ─────────────────────────────────────────
class VleResource(Base):
    __tablename__ = "vle_resources"

    id = Column(Integer, primary_key=True, index=True)
    id_site = Column(Integer, unique=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=True)
    activity_type = Column(String(100))
    week_from = Column(Integer, nullable=True)
    week_to = Column(Integer, nullable=True)


# ─────────────────────────────────────────
# RISK PREDICTIONS
# ─────────────────────────────────────────
class RiskPrediction(Base):
    __tablename__ = "risk_predictions"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    risk_score = Column(Float, nullable=False)
    risk_category = Column(SAEnum(RiskCategory, native_enum=False), nullable=False)
    features = Column(JSON, nullable=True)
    shap_values = Column(JSON, nullable=True)
    top_factors = Column(JSON, nullable=True)
    model_version = Column(String(50), nullable=True)
    predicted_at = Column(DateTime(timezone=True), server_default=func.now())

    student = relationship("Student", back_populates="risk_predictions")


# ─────────────────────────────────────────
# ALERTS
# ─────────────────────────────────────────
class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    alert_type = Column(String(100), nullable=False)
    severity = Column(SAEnum(AlertSeverity, native_enum=False), nullable=False)
    message = Column(Text, nullable=False)
    details = Column(JSON, nullable=True)
    is_read = Column(Boolean, default=False)
    is_resolved = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    resolved_at = Column(DateTime(timezone=True), nullable=True)

    student = relationship("Student", back_populates="alerts")


# ─────────────────────────────────────────
# INTERVENTIONS
# ─────────────────────────────────────────
class Intervention(Base):
    __tablename__ = "interventions"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    advisor_id = Column(Integer, ForeignKey("users.id"))
    intervention_type = Column(String(100), nullable=False)
    notes = Column(Text, nullable=True)
    status = Column(SAEnum(InterventionStatus, native_enum=False), default=InterventionStatus.SCHEDULED)
    risk_score_before = Column(Float, nullable=True)
    risk_score_after = Column(Float, nullable=True)
    scheduled_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    student = relationship("Student", back_populates="interventions")
    advisor = relationship("User", back_populates="interventions")


# ─────────────────────────────────────────
# PEER GROUPS
# ─────────────────────────────────────────
class PeerGroup(Base):
    __tablename__ = "peer_groups"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=True)
    avg_risk_score = Column(Float, default=0.0)
    avg_engagement_score = Column(Float, default=0.0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    course = relationship("Course", back_populates="peer_groups")
    members = relationship("PeerGroupMember", back_populates="group")


class PeerGroupMember(Base):
    __tablename__ = "peer_group_members"

    id = Column(Integer, primary_key=True, index=True)
    group_id = Column(Integer, ForeignKey("peer_groups.id"))
    student_id = Column(Integer, ForeignKey("students.id"))
    joined_at = Column(DateTime(timezone=True), server_default=func.now())

    group = relationship("PeerGroup", back_populates="members")
    student = relationship("Student", back_populates="peer_group_memberships")


# ─────────────────────────────────────────
# REPORTS
# ─────────────────────────────────────────
class Report(Base):
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, index=True)
    report_type = Column(String(50), nullable=False)
    title = Column(String(255))
    parameters = Column(JSON, nullable=True)
    file_path = Column(String(500), nullable=True)
    file_size = Column(Integer, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


# ─────────────────────────────────────────
# AUDIT LOGS
# ─────────────────────────────────────────
class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    action = Column(String(100), nullable=False)
    resource = Column(String(100), nullable=True)
    resource_id = Column(Integer, nullable=True)
    details = Column(JSON, nullable=True)
    ip_address = Column(String(50), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="audit_logs")


# ─────────────────────────────────────────
# MODEL TRAINING RUNS
# ─────────────────────────────────────────
class ModelTrainingRun(Base):
    __tablename__ = "model_training_runs"

    id = Column(Integer, primary_key=True, index=True)
    status = Column(String(50), default="running")
    model_type = Column(String(50), default="ensemble")
    accuracy = Column(Float, nullable=True)
    precision = Column(Float, nullable=True)
    recall = Column(Float, nullable=True)
    f1_score = Column(Float, nullable=True)
    confusion_matrix = Column(JSON, nullable=True)
    feature_importance = Column(JSON, nullable=True)
    num_students = Column(Integer, nullable=True)
    training_time_seconds = Column(Float, nullable=True)
    model_version = Column(String(50), nullable=True)
    error_message = Column(Text, nullable=True)
    started_at = Column(DateTime(timezone=True), server_default=func.now())
    completed_at = Column(DateTime(timezone=True), nullable=True)


# ─────────────────────────────────────────
# MEETINGS
# ─────────────────────────────────────────
class Meeting(Base):
    __tablename__ = "meetings"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    tutor_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(255), nullable=False)
    notes = Column(Text, nullable=True)
    scheduled_at = Column(DateTime(timezone=True), nullable=False)
    status = Column(SAEnum(InterventionStatus, native_enum=False), default=InterventionStatus.SCHEDULED)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    student = relationship("Student", back_populates="meetings", foreign_keys=[student_id])
    advisor = relationship("User", back_populates="meetings", foreign_keys=[tutor_id])


# ─────────────────────────────────────────
# MESSAGES
# ─────────────────────────────────────────
class Message(Base):
    __tablename__ = "messages"

    id = Column(Integer, primary_key=True, index=True)
    sender_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    receiver_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    content = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    sender = relationship("User", back_populates="messages_sent", foreign_keys=[sender_id])
    receiver = relationship("User", back_populates="messages_received", foreign_keys=[receiver_id])


# ─────────────────────────────────────────
# NOTIFICATIONS
# ─────────────────────────────────────────
class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    notification_type = Column(String(100), nullable=False)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="notifications", foreign_keys=[user_id])
