import random
import math
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.models import Student, PeerGroup, PeerGroupMember, RiskPrediction, Course
from app.core.logging import log
from typing import List


def generate_peer_groups(db: Session, course_id: int = None, group_size: int = 5) -> List[PeerGroup]:
    """
    Create balanced peer learning groups that mix students across risk categories.
    """
    # Get all students with their latest risk predictions
    query = db.query(Student)
    if course_id:
        query = query.filter(Student.course_id == course_id)
    students = query.all()

    if len(students) < group_size:
        log.warning(f"Not enough students ({len(students)}) for groups of size {group_size}")
        return []

    # Enrich with risk scores
    student_data = []
    for s in students:
        pred = db.query(RiskPrediction).filter(
            RiskPrediction.student_id == s.id
        ).order_by(RiskPrediction.predicted_at.desc()).first()

        student_data.append({
            "student": s,
            "risk_score": pred.risk_score if pred else 0.5,
            "risk_category": pred.risk_category if pred else "Medium",
        })

    # Sort by risk score (descending)
    student_data.sort(key=lambda x: x["risk_score"], reverse=True)

    # Delete existing groups for this course
    existing_groups = db.query(PeerGroup).filter(
        PeerGroup.course_id == course_id
    ).all() if course_id else db.query(PeerGroup).all()

    for group in existing_groups:
        db.query(PeerGroupMember).filter(PeerGroupMember.group_id == group.id).delete()
        db.delete(group)
    db.flush()

    # Balanced assignment: distribute high-risk students across groups
    num_groups = math.ceil(len(student_data) / group_size)
    groups = [[] for _ in range(num_groups)]

    # Round-robin assignment (ensures mix of risk levels)
    for i, student in enumerate(student_data):
        group_idx = i % num_groups
        groups[group_idx].append(student)

    # Create group records
    created_groups = []
    group_names = _generate_group_names(num_groups)

    for idx, group_members in enumerate(groups):
        if not group_members:
            continue

        avg_risk = sum(m["risk_score"] for m in group_members) / len(group_members)
        avg_engagement = sum(m["student"].engagement_score for m in group_members) / len(group_members)

        group = PeerGroup(
            name=group_names[idx],
            course_id=course_id,
            avg_risk_score=round(avg_risk, 4),
            avg_engagement_score=round(avg_engagement, 4),
        )
        db.add(group)
        db.flush()

        for member in group_members:
            pg_member = PeerGroupMember(
                group_id=group.id,
                student_id=member["student"].id,
            )
            db.add(pg_member)

        created_groups.append(group)

    db.commit()
    log.info(f"Created {len(created_groups)} peer groups")
    return created_groups


def _generate_group_names(n: int) -> List[str]:
    """Generate study group names."""
    prefixes = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta",
                "Eta", "Theta", "Iota", "Kappa", "Lambda", "Mu",
                "Nu", "Xi", "Omicron", "Pi", "Rho", "Sigma"]
    names = []
    for i in range(n):
        if i < len(prefixes):
            names.append(f"Study Group {prefixes[i]}")
        else:
            names.append(f"Study Group {i + 1}")
    return names
