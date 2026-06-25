from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.models import Alert, Student, WeeklyActivity, StudentAssessment, User, Notification
from app.core.logging import log
from typing import List


ALERT_RULES = {
    "no_activity_7_days": {
        "severity": "high",
        "message": "No LMS activity detected in the past 7 days",
    },
    "missed_assessment": {
        "severity": "high",
        "message": "One or more assessments not submitted",
    },
    "engagement_drop": {
        "severity": "medium",
        "message": "Significant drop in engagement detected (>40% reduction)",
    },
    "low_score": {
        "severity": "medium",
        "message": "Recent assessment score below 40%",
    },
    "critical_risk": {
        "severity": "critical",
        "message": "Student classified as Critical Risk — immediate intervention recommended",
    },
    "rapid_risk_increase": {
        "severity": "high",
        "message": "Risk score increased significantly in the past 2 weeks",
    },
    "zero_clicks": {
        "severity": "critical",
        "message": "Student has never accessed the LMS",
    },
}


def generate_alerts_for_all_students(db: Session) -> int:
    """Run alert generation rules for all students and persist new alerts."""
    students = db.query(Student).all()
    total_alerts = 0
    admins = db.query(User).filter(User.role == "admin").all()

    for student in students:
        try:
            alerts = _evaluate_student_alerts(db, student)
            for alert_data in alerts:
                # Avoid duplicate alerts (same type within 7 days)
                recent = db.query(Alert).filter(
                    Alert.student_id == student.id,
                    Alert.alert_type == alert_data["alert_type"],
                    Alert.created_at >= datetime.utcnow() - timedelta(days=7)
                ).first()
                if not recent:
                    alert = Alert(
                        student_id=student.id,
                        alert_type=alert_data["alert_type"],
                        severity=alert_data["severity"],
                        message=alert_data["message"],
                        details=alert_data.get("details"),
                    )
                    db.add(alert)
                    total_alerts += 1

                    # Trigger notification for critical risk alerts
                    if alert.alert_type == "critical_risk":
                        # Notify the advisor/tutor
                        if student.advisor_id:
                            db.add(Notification(
                                user_id=student.advisor_id,
                                title="New Critical Risk Student",
                                message=f"Student {student.name or student.student_id} is now classified as Critical Risk. Immediate intervention is recommended.",
                                notification_type="new_critical_risk",
                                is_read=False
                            ))

                        # Notify all admins
                        for admin in admins:
                            db.add(Notification(
                                user_id=admin.id,
                                title="New Critical Risk Student Alert",
                                message=f"Student {student.name or student.student_id} has triggered a Critical Risk alert. Advisor: {student.advisor.name if student.advisor else 'Unassigned'}",
                                notification_type="new_critical_risk",
                                is_read=False
                            ))
        except Exception as e:
            log.warning(f"Alert generation failed for student {student.id}: {e}")

    db.commit()
    log.info(f"Generated {total_alerts} new alerts and risk notifications")
    return total_alerts


def _evaluate_student_alerts(db: Session, student: Student) -> List[dict]:
    """Evaluate all alert rules for a single student."""
    alerts = []
    from app.db.models import RiskPrediction

    # Get latest prediction
    prediction = db.query(RiskPrediction).filter(
        RiskPrediction.student_id == student.id
    ).order_by(RiskPrediction.predicted_at.desc()).first()

    # ── RULE 1: Critical Risk ──────────────────────────
    if prediction and prediction.risk_category == "Critical":
        alerts.append({
            "alert_type": "critical_risk",
            "severity": "critical",
            "message": ALERT_RULES["critical_risk"]["message"],
            "details": {"risk_score": prediction.risk_score},
        })

    # ── RULE 2: Zero LMS activity ─────────────────────
    from app.db.models import StudentActivity
    activity_count = db.query(StudentActivity).filter(
        StudentActivity.student_id == student.id
    ).count()

    if activity_count == 0:
        alerts.append({
            "alert_type": "zero_clicks",
            "severity": "critical",
            "message": ALERT_RULES["zero_clicks"]["message"],
            "details": {},
        })
    else:
        # ── RULE 3: No activity in 7 days (relative) ──
        recent_weekly = db.query(WeeklyActivity).filter(
            WeeklyActivity.student_id == student.id
        ).order_by(WeeklyActivity.week.desc()).first()

        all_weekly = db.query(WeeklyActivity).filter(
            WeeklyActivity.student_id == student.id
        ).order_by(WeeklyActivity.week.desc()).limit(4).all()

        if recent_weekly and recent_weekly.total_clicks == 0:
            alerts.append({
                "alert_type": "no_activity_7_days",
                "severity": "high",
                "message": ALERT_RULES["no_activity_7_days"]["message"],
                "details": {"last_week": recent_weekly.week},
            })

        # ── RULE 4: Engagement Drop ───────────────────
        if len(all_weekly) >= 4:
            recent_avg = sum(w.total_clicks for w in all_weekly[:2]) / 2
            older_avg = sum(w.total_clicks for w in all_weekly[2:4]) / 2
            if older_avg > 0 and recent_avg < older_avg * 0.6:
                drop_pct = int((1 - recent_avg / older_avg) * 100)
                alerts.append({
                    "alert_type": "engagement_drop",
                    "severity": "medium",
                    "message": f"Engagement dropped by {drop_pct}% compared to previous weeks",
                    "details": {"drop_percentage": drop_pct},
                })

    # ── RULE 5: Missed Assessment ─────────────────────
    from app.db.models import Assessment
    student_assessments = db.query(StudentAssessment).filter(
        StudentAssessment.student_id == student.id
    ).all()
    submitted_ids = {sa.assessment_id for sa in student_assessments if sa.date_submitted is not None}

    if student.course_id:
        total_assessments = db.query(Assessment).filter(
            Assessment.course_id == student.course_id
        ).count()
        if total_assessments > 0 and len(submitted_ids) < total_assessments:
            missed = total_assessments - len(submitted_ids)
            alerts.append({
                "alert_type": "missed_assessment",
                "severity": "high",
                "message": f"Student has missed {missed} assessment(s)",
                "details": {"missed_count": missed, "total": total_assessments},
            })

    # ── RULE 6: Low Assessment Score ─────────────────
    scores = [sa.score for sa in student_assessments if sa.score is not None]
    if scores and min(scores[-3:]) < 40:
        alerts.append({
            "alert_type": "low_score",
            "severity": "medium",
            "message": f"Recent assessment score below 40% ({min(scores[-3:]):.1f})",
            "details": {"min_recent_score": min(scores[-3:])},
        })

    return alerts
