from pydantic import BaseModel, EmailStr
from typing import Optional, List, Any
from datetime import datetime
from enum import Enum


# ─────────────────────────────────────────
# ENUMS
# ─────────────────────────────────────────
class UserRole(str, Enum):
    ADMIN = "admin"
    TUTOR = "tutor"
    ADVISOR = "advisor"
    STUDENT = "student"


class RiskCategory(str, Enum):
    LOW = "Low"
    MEDIUM = "Medium"
    HIGH = "High"
    CRITICAL = "Critical"


class AlertSeverity(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class InterventionStatus(str, Enum):
    SCHEDULED = "scheduled"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


# ─────────────────────────────────────────
# AUTH SCHEMAS
# ─────────────────────────────────────────
class LoginRequest(BaseModel):
    email: str
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserResponse"


class UserResponse(BaseModel):
    id: int
    email: str
    name: str
    role: UserRole
    is_active: bool
    last_login: Optional[datetime] = None
    created_at: datetime
    student_profile_id: Optional[int] = None

    class Config:
        from_attributes = True


class UserCreate(BaseModel):
    email: EmailStr
    name: str
    password: str
    role: UserRole = UserRole.ADVISOR


# ─────────────────────────────────────────
# COURSE SCHEMAS
# ─────────────────────────────────────────
class CourseResponse(BaseModel):
    id: int
    code_module: str
    code_presentation: str
    module_presentation_length: Optional[int]

    class Config:
        from_attributes = True


# ─────────────────────────────────────────
# STUDENT SCHEMAS
# ─────────────────────────────────────────
class StudentListItem(BaseModel):
    id: int
    student_id: int
    name: Optional[str]
    gender: Optional[str]
    region: Optional[str]
    age_band: Optional[str]
    imd_band: Optional[str]
    highest_education: Optional[str]
    studied_credits: Optional[int]
    num_of_prev_attempts: int
    engagement_score: float
    current_status: str
    course: Optional[CourseResponse]
    latest_risk_score: Optional[float] = None
    latest_risk_category: Optional[str] = None

    class Config:
        from_attributes = True


class StudentDetail(StudentListItem):
    final_result: Optional[str]
    disability: Optional[str]
    weekly_activity: Optional[List[Any]] = []
    recent_assessments: Optional[List[Any]] = []
    interventions: Optional[List[Any]] = []
    latest_prediction: Optional[Any] = None
    peer_group: Optional[Any] = None

    class Config:
        from_attributes = True


class StudentFilterParams(BaseModel):
    search: Optional[str] = None
    risk_category: Optional[str] = None
    course_id: Optional[int] = None
    status: Optional[str] = None
    page: int = 1
    page_size: int = 20
    sort_by: str = "student_id"
    sort_dir: str = "asc"


# ─────────────────────────────────────────
# RISK PREDICTION SCHEMAS
# ─────────────────────────────────────────
class RiskPredictionResponse(BaseModel):
    id: int
    student_id: int
    risk_score: float
    risk_category: RiskCategory
    features: Optional[dict] = None
    shap_values: Optional[dict] = None
    top_factors: Optional[List[dict]] = None
    model_version: Optional[str] = None
    predicted_at: datetime

    class Config:
        from_attributes = True


# ─────────────────────────────────────────
# ALERT SCHEMAS
# ─────────────────────────────────────────
class AlertResponse(BaseModel):
    id: int
    student_id: int
    student_name: Optional[str] = None
    alert_type: str
    severity: AlertSeverity
    message: str
    details: Optional[dict] = None
    is_read: bool
    is_resolved: bool
    created_at: datetime

    class Config:
        from_attributes = True


class AlertUpdate(BaseModel):
    is_read: Optional[bool] = None
    is_resolved: Optional[bool] = None


# ─────────────────────────────────────────
# INTERVENTION SCHEMAS
# ─────────────────────────────────────────
class InterventionCreate(BaseModel):
    student_id: int
    intervention_type: str
    notes: Optional[str] = None
    scheduled_at: Optional[datetime] = None
    risk_score_before: Optional[float] = None


class InterventionUpdate(BaseModel):
    notes: Optional[str] = None
    status: Optional[InterventionStatus] = None
    risk_score_after: Optional[float] = None
    completed_at: Optional[datetime] = None


class InterventionResponse(BaseModel):
    id: int
    student_id: int
    advisor_id: int
    advisor_name: Optional[str] = None
    intervention_type: str
    notes: Optional[str] = None
    status: InterventionStatus
    risk_score_before: Optional[float] = None
    risk_score_after: Optional[float] = None
    scheduled_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ─────────────────────────────────────────
# DASHBOARD SCHEMAS
# ─────────────────────────────────────────
class DashboardStats(BaseModel):
    total_students: int
    active_students: int
    at_risk_count: int
    critical_count: int
    retention_rate: float
    avg_engagement_score: float
    total_courses: int
    total_assessments: int
    total_alerts: int
    active_interventions: int
    model_accuracy: Optional[float] = None
    last_training: Optional[datetime] = None

    model_config = {"protected_namespaces": ()}


class RiskDistribution(BaseModel):
    low: int
    medium: int
    high: int
    critical: int


class WeeklyTrend(BaseModel):
    week: int
    low: int
    medium: int
    high: int
    critical: int
    avg_engagement: float


# ─────────────────────────────────────────
# TRAINING SCHEMAS
# ─────────────────────────────────────────
class TrainingResult(BaseModel):
    status: str
    accuracy: Optional[float] = None
    precision: Optional[float] = None
    recall: Optional[float] = None
    f1_score: Optional[float] = None
    confusion_matrix: Optional[List[List[int]]] = None
    feature_importance: Optional[List[dict]] = None
    num_students: Optional[int] = None
    training_time_seconds: Optional[float] = None
    model_version: Optional[str] = None
    message: str

    model_config = {"protected_namespaces": ()}


# ─────────────────────────────────────────
# UPLOAD SCHEMAS
# ─────────────────────────────────────────
class UploadResult(BaseModel):
    status: str
    message: str
    files_processed: List[str]
    stats: Optional[dict] = None
    errors: Optional[List[str]] = None


# ─────────────────────────────────────────
# PEER GROUP SCHEMAS
# ─────────────────────────────────────────
class PeerGroupResponse(BaseModel):
    id: int
    name: str
    course_id: Optional[int]
    avg_risk_score: float
    avg_engagement_score: float
    member_count: int
    members: Optional[List[Any]] = []
    created_at: datetime

    class Config:
        from_attributes = True


# ─────────────────────────────────────────
# ANALYTICS SCHEMAS
# ─────────────────────────────────────────
class EngagementTrend(BaseModel):
    week: int
    avg_clicks: float
    avg_active_days: float
    student_count: int


class AssessmentTrend(BaseModel):
    assessment_id: int
    assessment_type: str
    avg_score: float
    submission_rate: float


class PaginatedResponse(BaseModel):
    items: List[Any]
    total: int
    page: int
    page_size: int
    pages: int


# ─────────────────────────────────────────
# NEW SCHEMAS FOR REDESIGN PORTALS
# ─────────────────────────────────────────
class MeetingCreate(BaseModel):
    student_id: int
    tutor_id: int
    title: str
    notes: Optional[str] = None
    scheduled_at: datetime


class MeetingResponse(BaseModel):
    id: int
    student_id: int
    student_name: Optional[str] = None
    tutor_id: int
    tutor_name: Optional[str] = None
    title: str
    notes: Optional[str] = None
    scheduled_at: datetime
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


class MessageCreate(BaseModel):
    receiver_id: int
    content: str


class MessageResponse(BaseModel):
    id: int
    sender_id: int
    sender_name: Optional[str] = None
    receiver_id: int
    receiver_name: Optional[str] = None
    content: str
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True


class NotificationResponse(BaseModel):
    id: int
    user_id: int
    title: str
    message: str
    notification_type: str
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True

