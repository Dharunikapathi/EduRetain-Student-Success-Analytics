from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.core.security import get_current_active_user
from app.services.dashboard_service import (
    get_dashboard_stats, get_risk_distribution,
    get_weekly_risk_trend, get_engagement_analytics, get_course_performance
)

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/stats")
async def dashboard_stats(
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    return get_dashboard_stats(db)


@router.get("/risk-distribution")
async def risk_distribution(
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    dist = get_risk_distribution(db)
    return [
        {"risk": "Critical", "count": dist.get("critical", 0)},
        {"risk": "High", "count": dist.get("high", 0)},
        {"risk": "Medium", "count": dist.get("medium", 0)},
        {"risk": "Low", "count": dist.get("low", 0)}
    ]


@router.get("/weekly-trend")
async def weekly_trend(
    weeks: int = 12,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    return get_weekly_risk_trend(db, weeks)


@router.get("/engagement")
async def engagement_analytics(
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    return get_engagement_analytics(db)


@router.get("/engagement-trend")
async def engagement_trend(
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    return get_engagement_analytics(db)


@router.get("/course-performance")
async def course_performance(
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    return get_course_performance(db)
