"""
Demo data seeder for Student Success Analytics Platform.
Generates realistic synthetic OULAD-like data for 300 students across 3 courses.
Run: python -m scripts.seed_demo_data
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import random
import numpy as np
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from app.db.database import SessionLocal, create_tables
from app.db.models import (
    User, Course, Student, Assessment, StudentAssessment,
    StudentActivity, WeeklyActivity
)
from app.core.security import get_password_hash
from app.core.logging import log

random.seed(42)
np.random.seed(42)

COURSES = [
    {"code_module": "AAA", "code_presentation": "2014J", "length": 39},
    {"code_module": "BBB", "code_presentation": "2014J", "length": 39},
    {"code_module": "CCC", "code_presentation": "2014B", "length": 26},
]

REGIONS = ["South East", "South West", "North West", "Scotland", "Wales", "East Anglia", "East Midlands"]
AGE_BANDS = ["0-35", "35-55", "55<="]
IMD_BANDS = ["0-10%", "10-20", "20-30%", "30-40%", "40-50%", "50-60%", "60-70%", "70-80%", "80-90%", "90-100%"]
EDUCATIONS = ["No Formal quals", "Lower Than A Level", "A Level or Equivalent", "HE Qualification", "Post Graduate Qualification"]
FINAL_RESULTS = ["Pass", "Distinction", "Fail", "Withdrawn"]
RESULT_WEIGHTS = [0.40, 0.20, 0.20, 0.20]

FIRST_NAMES = [
    "James", "Emma", "Oliver", "Sophie", "William", "Charlotte", "Noah", "Amelia",
    "Liam", "Isabella", "Ethan", "Mia", "Lucas", "Lily", "Mason", "Grace",
    "Logan", "Ella", "Aiden", "Scarlett", "Carter", "Aria", "Jackson", "Chloe",
    "Sebastian", "Luna", "Jack", "Penelope", "Owen", "Layla", "Samuel", "Nora",
    "Henry", "Zoe", "Alexander", "Hannah", "Daniel", "Ellie", "Matthew", "Avery",
    "Jayden", "Abigail", "David", "Emily", "Joseph", "Madison", "Andrew", "Brianna",
]

LAST_NAMES = [
    "Smith", "Johnson", "Williams", "Jones", "Brown", "Davis", "Miller", "Wilson",
    "Moore", "Taylor", "Anderson", "Thomas", "Jackson", "White", "Harris", "Martin",
    "Thompson", "Garcia", "Martinez", "Robinson", "Clark", "Rodriguez", "Lewis", "Lee",
    "Walker", "Hall", "Allen", "Young", "Hernandez", "King", "Wright", "Lopez",
    "Hill", "Scott", "Green", "Adams", "Baker", "Gonzalez", "Nelson", "Carter",
]

INTERVENTION_TYPES = [
    "Tutor Meeting", "Email Reminder", "Mentor Assignment",
    "Academic Support Plan", "Peer Tutor Assignment", "Counseling Referral",
    "Course Adjustment", "Study Skills Workshop"
]


def seed_users(db: Session):
    """Create demo user accounts."""
    demo_users = [
        {"email": "admin@university.edu", "name": "Dr. Sarah Mitchell", "password": "admin123", "role": "admin"},
        {"email": "tutor@university.edu", "name": "Prof. James Chen", "password": "tutor123", "role": "tutor"},
        {"email": "advisor@university.edu", "name": "Ms. Emily Rodriguez", "password": "advisor123", "role": "advisor"},
    ]

    created = 0
    for u in demo_users:
        existing = db.query(User).filter(User.email == u["email"]).first()
        if not existing:
            user = User(
                email=u["email"],
                name=u["name"],
                password_hash=get_password_hash(u["password"]),
                role=u["role"],
                is_active=True,
            )
            db.add(user)
            created += 1

    db.commit()
    log.info(f"Created {created} demo users")
    return created


def seed_courses(db: Session):
    """Create demo courses."""
    created = 0
    course_ids = []
    for c in COURSES:
        existing = db.query(Course).filter(
            Course.code_module == c["code_module"],
            Course.code_presentation == c["code_presentation"]
        ).first()
        if not existing:
            course = Course(
                code_module=c["code_module"],
                code_presentation=c["code_presentation"],
                module_presentation_length=c["length"],
            )
            db.add(course)
            db.flush()
            course_ids.append(course.id)
            created += 1
        else:
            course_ids.append(existing.id)

    db.commit()
    log.info(f"Created {created} demo courses")
    return course_ids


def seed_assessments(db: Session, course_ids: list):
    """Create assessments for each course."""
    assessment_map = {}
    aid = 10000
    for course_id in course_ids:
        assessments = []
        # 3 TMA + 1 Exam per course
        for j in range(3):
            a = Assessment(
                assessment_id=aid,
                course_id=course_id,
                assessment_type="TMA",
                date=(j + 1) * 8,
                weight=20.0,
            )
            db.add(a)
            db.flush()
            assessments.append(a.id)
            aid += 1

        exam = Assessment(
            assessment_id=aid,
            course_id=course_id,
            assessment_type="Exam",
            date=39,
            weight=40.0,
        )
        db.add(exam)
        db.flush()
        assessments.append(exam.id)
        aid += 1
        assessment_map[course_id] = assessments

    db.commit()
    return assessment_map


def _generate_student_profile(student_id: int, course_id: int, final_result: str) -> dict:
    """Generate realistic student demographics."""
    is_struggling = final_result in ["Fail", "Withdrawn"]
    idx = student_id % len(FIRST_NAMES)
    first = FIRST_NAMES[idx]
    last = LAST_NAMES[(student_id // len(FIRST_NAMES)) % len(LAST_NAMES)]

    return {
        "student_id": student_id,
        "name": f"{first} {last}",
        "gender": random.choice(["M", "F"]),
        "region": random.choice(REGIONS),
        "highest_education": random.choice(EDUCATIONS),
        "imd_band": random.choice(IMD_BANDS[:6] if is_struggling else IMD_BANDS),
        "age_band": random.choice(AGE_BANDS),
        "num_of_prev_attempts": random.choices([0, 1, 2], weights=[0.7, 0.2, 0.1])[0] if is_struggling else 0,
        "studied_credits": random.choice([60, 120, 240]),
        "disability": random.choices(["Y", "N"], weights=[0.1, 0.9])[0],
        "final_result": final_result,
        "course_id": course_id,
        "current_status": "Active" if final_result in ["Pass", "Distinction"] else final_result,
    }


def _generate_assessment_scores(final_result: str, num_assessments: int) -> list:
    """Generate realistic assessment scores based on outcome."""
    if final_result == "Distinction":
        base, std = 80, 10
    elif final_result == "Pass":
        base, std = 65, 12
    elif final_result == "Fail":
        base, std = 35, 15
    else:  # Withdrawn — may have some early scores
        base, std = 45, 20

    scores = []
    for i in range(num_assessments):
        if final_result == "Withdrawn" and i > num_assessments // 2:
            scores.append(None)  # Didn't submit later assessments
        else:
            score = float(np.clip(np.random.normal(base, std), 0, 100))
            scores.append(round(score, 1))

    return scores


def _generate_vle_activity(final_result: str, course_weeks: int) -> list:
    """Generate weekly VLE activity data."""
    if final_result == "Distinction":
        base_clicks, variance = 300, 100
        active_rate = 0.95
    elif final_result == "Pass":
        base_clicks, variance = 180, 80
        active_rate = 0.80
    elif final_result == "Fail":
        base_clicks, variance = 80, 60
        active_rate = 0.55
    else:  # Withdrawn
        base_clicks, variance = 60, 50
        active_rate = 0.40

    weekly = []
    for week in range(course_weeks):
        is_active = random.random() < active_rate

        # Withdrawn students drop off
        if final_result == "Withdrawn" and week > course_weeks * 0.5:
            is_active = random.random() < 0.1

        if is_active:
            clicks = max(0, int(np.random.normal(base_clicks, variance)))
            logins = random.randint(3, 15)
            active_days = random.randint(2, 7)
        else:
            clicks = random.randint(0, 20)
            logins = random.randint(0, 2)
            active_days = random.randint(0, 1)

        weekly.append({
            "week": week,
            "total_clicks": clicks,
            "login_count": logins,
            "active_days": active_days,
        })

    return weekly


def seed_students(db: Session, course_ids: list, assessment_map: dict, num_students: int = 300):
    """Generate synthetic student data."""
    existing_count = db.query(Student).count()
    if existing_count > 0:
        log.info(f"Students already exist ({existing_count}), skipping")
        return

    # Fetch tutors/advisors to assign students to
    staff_users = db.query(User).filter(User.role.in_(["tutor", "advisor"])).all()
    staff_ids = [u.id for u in staff_users] if staff_users else []

    students_per_course = num_students // len(course_ids)
    base_sid = 1000000

    # Hash student password once
    student_pw_hash = get_password_hash("student123")

    total_created = 0
    for course_id in course_ids:
        course = db.query(Course).filter(Course.id == course_id).first()
        course_weeks = course.module_presentation_length or 39

        assessments = assessment_map.get(course_id, [])

        for i in range(students_per_course):
            sid = base_sid + total_created
            final_result = random.choices(FINAL_RESULTS, weights=RESULT_WEIGHTS)[0]
            profile = _generate_student_profile(sid, course_id, final_result)

            # Assign advisor
            assigned_advisor_id = None
            if staff_ids:
                assigned_advisor_id = staff_ids[total_created % len(staff_ids)]
                profile["advisor_id"] = assigned_advisor_id

            student = Student(**profile, engagement_score=0)
            db.add(student)
            db.flush()

            # Create User record for student
            student_user = User(
                email=f"{sid}@university.edu",
                name=profile["name"],
                password_hash=student_pw_hash,
                role="student",
                is_active=True,
                student_profile_id=student.id,
            )
            db.add(student_user)

            # Assessment scores
            scores = _generate_assessment_scores(final_result, len(assessments))
            for j, assessment_id in enumerate(assessments):
                score = scores[j] if j < len(scores) else None
                sa = StudentAssessment(
                    student_id=student.id,
                    assessment_id=assessment_id,
                    score=score,
                    date_submitted=j * 8 + 7 if score is not None else None,
                    is_banked=False,
                )
                db.add(sa)

            # Weekly activity
            weekly_data = _generate_vle_activity(final_result, course_weeks)
            total_clicks = 0
            for wd in weekly_data:
                wa = WeeklyActivity(
                    student_id=student.id,
                    week=wd["week"],
                    total_clicks=wd["total_clicks"],
                    login_count=wd["login_count"],
                    active_days=wd["active_days"],
                    avg_session_clicks=wd["total_clicks"] / max(wd["login_count"], 1),
                )
                db.add(wa)
                total_clicks += wd["total_clicks"]

                # Raw activity records (2 per week if active)
                if wd["total_clicks"] > 0:
                    activity = StudentActivity(
                        student_id=student.id,
                        date=wd["week"] * 7 + random.randint(0, 6),
                        activity_type=random.choice(["resource", "forumng", "quiz", "oucontent", "homepage"]),
                        clicks=wd["total_clicks"],
                    )
                    db.add(activity)

            total_created += 1

        if total_created % 50 == 0:
            db.flush()
            log.info(f"Created {total_created} students & student user credentials...")

    db.commit()
    log.info(f"Total students created: {total_created}")
    return total_created


def seed_interventions(db: Session):
    """Create sample interventions."""
    from app.db.models import Intervention
    existing = db.query(Intervention).count()
    if existing > 0:
        return

    advisor = db.query(User).filter(User.role == "advisor").first()
    if not advisor:
        return

    # Get high-risk students (those with fail/withdrawn results)
    at_risk = db.query(Student).filter(
        Student.final_result.in_(["Fail", "Withdrawn"])
    ).limit(30).all()

    count = 0
    for student in at_risk:
        num_interventions = random.randint(1, 3)
        for _ in range(num_interventions):
            status = random.choices(
                ["completed", "scheduled", "cancelled"],
                weights=[0.6, 0.3, 0.1]
            )[0]

            risk_before = round(random.uniform(0.55, 0.95), 3)
            risk_after = round(random.uniform(0.30, risk_before), 3) if status == "completed" else None

            days_ago = random.randint(7, 60)
            intervention = Intervention(
                student_id=student.id,
                advisor_id=advisor.id,
                intervention_type=random.choice(INTERVENTION_TYPES),
                notes=random.choice([
                    "Student expressed concerns about workload. Action plan created.",
                    "Reviewed assessment performance. Additional resources shared.",
                    "Discussed time management strategies.",
                    "Student struggling with core concepts. Peer tutor assigned.",
                    "Follow-up session scheduled for next week.",
                    None,
                ]),
                status=status,
                risk_score_before=risk_before,
                risk_score_after=risk_after,
                scheduled_at=datetime.utcnow() - timedelta(days=days_ago),
                completed_at=datetime.utcnow() - timedelta(days=days_ago - 3) if status == "completed" else None,
            )
            db.add(intervention)
            count += 1

    db.commit()
    log.info(f"Created {count} demo interventions")


def main():
    log.info("=" * 60)
    log.info("SEEDING DEMO DATA")
    log.info("=" * 60)

    create_tables()
    db = SessionLocal()

    try:
        seed_users(db)
        course_ids = seed_courses(db)
        assessment_map = seed_assessments(db, course_ids)
        seed_students(db, course_ids, assessment_map, num_students=300)
        seed_interventions(db)

        log.info("=" * 60)
        log.info("Demo data seeding COMPLETE!")
        log.info("Login credentials:")
        log.info("  Admin:   admin@university.edu / admin123")
        log.info("  Tutor:   tutor@university.edu / tutor123")
        log.info("  Advisor: advisor@university.edu / advisor123")
        log.info("=" * 60)

    finally:
        db.close()


if __name__ == "__main__":
    main()
