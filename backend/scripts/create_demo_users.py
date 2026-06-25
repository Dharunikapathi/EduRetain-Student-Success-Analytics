#!/usr/bin/env python3
"""
Create demo users for the Student Success Analytics Platform.

Run this after the database has been initialized:
    python -m scripts.create_demo_users

Or with uvicorn running, hit: POST /api/v1/auth/setup-demo
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.db.database import SessionLocal, create_tables
from app.db.models import User, UserRole
from app.core.security import get_password_hash


DEMO_USERS = [
    {
        "email": "admin@university.edu",
        "name": "Dr. Sarah Mitchell",
        "role": UserRole.ADMIN,
        "password": "admin123",
    },
    {
        "email": "advisor@university.edu",
        "name": "James Rodriguez",
        "role": UserRole.ADVISOR,
        "password": "advisor123",
    },
    {
        "email": "tutor@university.edu",
        "name": "Prof. Emily Chen",
        "role": UserRole.TUTOR,
        "password": "tutor123",
    },
    {
        "email": "advisor2@university.edu",
        "name": "Dr. Michael Osei",
        "role": UserRole.ADVISOR,
        "password": "advisor123",
    },
]


def create_demo_users():
    create_tables()
    db = SessionLocal()
    created = 0
    skipped = 0

    print("Creating demo users...")
    for user_data in DEMO_USERS:
        existing = db.query(User).filter(User.email == user_data["email"]).first()
        if existing:
            print(f"  [skip]    {user_data['email']} — already exists")
            skipped += 1
            continue

        user = User(
            email=user_data["email"],
            name=user_data["name"],
            role=user_data["role"],
            password_hash=get_password_hash(user_data["password"]),
            is_active=True,
        )
        db.add(user)
        created += 1
        print(f"  [created] {user_data['email']} ({user_data['role'].value}) — password: {user_data['password']}")

    db.commit()
    db.close()
    print(f"\nDone! Created {created} users, skipped {skipped}.")
    print("\nDemo credentials:")
    print("  Admin:   admin@university.edu    / admin123")
    print("  Advisor: advisor@university.edu  / advisor123")
    print("  Tutor:   tutor@university.edu    / tutor123")


if __name__ == "__main__":
    create_demo_users()
