import os
import io
import zipfile
import pandas as pd
import numpy as np
from sqlalchemy.orm import Session
from datetime import datetime
from typing import List, Optional, Dict, Any
from fastapi import UploadFile
from app.db.models import (
    Student, Course, Assessment, StudentAssessment,
    StudentActivity, WeeklyActivity, VleResource
)
from app.core.logging import log
from app.core.config import settings


REQUIRED_FILES = {
    "studentInfo.csv",
    "studentVle.csv",
    "studentAssessment.csv",
    "studentRegistration.csv",
    "assessments.csv",
    "courses.csv",
    "vle.csv",
}

OPTIONAL_FILES = set()


async def process_uploaded_files(
    files: List[UploadFile],
    db: Session
) -> Dict[str, Any]:
    """
    Main entry point: accept uploaded CSV files, validate, clean, and import to DB.
    """
    log.info(f"Processing {len(files)} uploaded files")
    saved_files = {}
    errors = []
    files_processed = []

    # Save all files to upload directory
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    for file in files:
        if not file.filename.endswith(".csv"):
            errors.append(f"Invalid file type: {file.filename} (must be .csv)")
            continue
        content = await file.read()
        path = os.path.join(settings.UPLOAD_DIR, file.filename)
        with open(path, "wb") as f:
            f.write(content)
        saved_files[file.filename] = path
        log.info(f"Saved {file.filename} ({len(content)} bytes)")

    # Import each file
    stats = {}

    try:
        if "courses.csv" in saved_files:
            n = _import_courses(saved_files["courses.csv"], db)
            stats["courses"] = n
            files_processed.append("courses.csv")

        if "studentInfo.csv" in saved_files:
            n = _import_students(saved_files["studentInfo.csv"], db)
            stats["students"] = n
            files_processed.append("studentInfo.csv")

        if "assessments.csv" in saved_files:
            n = _import_assessments(saved_files["assessments.csv"], db)
            stats["assessments"] = n
            files_processed.append("assessments.csv")

        if "vle.csv" in saved_files:
            n = _import_vle(saved_files["vle.csv"], db)
            stats["vle_resources"] = n
            files_processed.append("vle.csv")

        if "studentAssessment.csv" in saved_files:
            n = _import_student_assessments(saved_files["studentAssessment.csv"], db)
            stats["student_assessments"] = n
            files_processed.append("studentAssessment.csv")

        if "studentVle.csv" in saved_files:
            n, w = _import_student_vle(saved_files["studentVle.csv"], db)
            stats["vle_interactions"] = n
            stats["weekly_activity_records"] = w
            files_processed.append("studentVle.csv")

        db.commit()
        log.info(f"Data import complete. Stats: {stats}")

    except Exception as e:
        db.rollback()
        log.error(f"Import failed: {e}")
        errors.append(str(e))
        raise

    return {
        "status": "success",
        "message": f"Successfully imported {len(files_processed)} files",
        "files_processed": files_processed,
        "stats": stats,
        "errors": errors,
    }


def _import_courses(path: str, db: Session) -> int:
    df = pd.read_csv(path)
    df.columns = df.columns.str.strip()
    count = 0
    for _, row in df.iterrows():
        existing = db.query(Course).filter(
            Course.code_module == str(row.get("code_module", "")),
            Course.code_presentation == str(row.get("code_presentation", ""))
        ).first()
        if not existing:
            course = Course(
                code_module=str(row.get("code_module", "")),
                code_presentation=str(row.get("code_presentation", "")),
                module_presentation_length=_safe_int(row.get("module_presentation_length")),
            )
            db.add(course)
            count += 1
    db.flush()
    log.info(f"Imported {count} new courses")
    return count


def _import_students(path: str, db: Session) -> int:
    df = pd.read_csv(path)
    df.columns = df.columns.str.strip()
    count = 0

    # Build course lookup
    courses = {(c.code_module, c.code_presentation): c.id
               for c in db.query(Course).all()}

    for _, row in df.iterrows():
        sid = _safe_int(row.get("id_student"))
        if sid is None:
            continue
        existing = db.query(Student).filter(Student.student_id == sid).first()
        if not existing:
            course_key = (str(row.get("code_module", "")), str(row.get("code_presentation", "")))
            course_id = courses.get(course_key)

            # Generate a plausible name from ID
            name = _generate_student_name(sid)

            student = Student(
                student_id=sid,
                name=name,
                gender=str(row.get("gender", "")) or None,
                region=str(row.get("region", "")) or None,
                highest_education=str(row.get("highest_education", "")) or None,
                imd_band=str(row.get("imd_band", "")) or None,
                age_band=str(row.get("age_band", "")) or None,
                num_of_prev_attempts=_safe_int(row.get("num_of_prev_attempts")) or 0,
                studied_credits=_safe_int(row.get("studied_credits")),
                disability=str(row.get("disability", "")) or None,
                final_result=str(row.get("final_result", "")) or None,
                course_id=course_id,
                current_status="Active" if row.get("final_result") not in ["Withdrawn", "Fail"] else str(row.get("final_result", "Active")),
            )
            db.add(student)
            count += 1
    db.flush()
    log.info(f"Imported {count} new students")
    return count


def _import_assessments(path: str, db: Session) -> int:
    df = pd.read_csv(path)
    df.columns = df.columns.str.strip()
    courses = {(c.code_module, c.code_presentation): c.id
               for c in db.query(Course).all()}
    count = 0
    for _, row in df.iterrows():
        aid = _safe_int(row.get("id_assessment"))
        if aid is None:
            continue
        existing = db.query(Assessment).filter(Assessment.assessment_id == aid).first()
        if not existing:
            course_key = (str(row.get("code_module", "")), str(row.get("code_presentation", "")))
            assessment = Assessment(
                assessment_id=aid,
                course_id=courses.get(course_key),
                assessment_type=str(row.get("assessment_type", "")),
                date=_safe_int(row.get("date")),
                weight=_safe_float(row.get("weight")) or 0.0,
            )
            db.add(assessment)
            count += 1
    db.flush()
    log.info(f"Imported {count} new assessments")
    return count


def _import_vle(path: str, db: Session) -> int:
    df = pd.read_csv(path)
    df.columns = df.columns.str.strip()
    courses = {(c.code_module, c.code_presentation): c.id
               for c in db.query(Course).all()}
    count = 0
    for _, row in df.iterrows():
        site_id = _safe_int(row.get("id_site"))
        if site_id is None:
            continue
        existing = db.query(VleResource).filter(VleResource.id_site == site_id).first()
        if not existing:
            course_key = (str(row.get("code_module", "")), str(row.get("code_presentation", "")))
            vle = VleResource(
                id_site=site_id,
                course_id=courses.get(course_key),
                activity_type=str(row.get("activity_type", "")),
                week_from=_safe_int(row.get("week_from")),
                week_to=_safe_int(row.get("week_to")),
            )
            db.add(vle)
            count += 1
    db.flush()
    log.info(f"Imported {count} VLE resources")
    return count


def _import_student_assessments(path: str, db: Session) -> int:
    df = pd.read_csv(path)
    df.columns = df.columns.str.strip()

    student_map = {s.student_id: s.id for s in db.query(Student).all()}
    assessment_map = {a.assessment_id: a.id for a in db.query(Assessment).all()}

    count = 0
    batch_size = 500
    batch = []

    for _, row in df.iterrows():
        sid = _safe_int(row.get("id_student"))
        aid = _safe_int(row.get("id_assessment"))
        if sid is None or aid is None:
            continue
        db_sid = student_map.get(sid)
        db_aid = assessment_map.get(aid)
        if db_sid is None or db_aid is None:
            continue

        sa = StudentAssessment(
            student_id=db_sid,
            assessment_id=db_aid,
            score=_safe_float(row.get("score")),
            is_banked=bool(row.get("is_banked", 0)),
            date_submitted=_safe_int(row.get("date_submitted")),
        )
        batch.append(sa)
        count += 1

        if len(batch) >= batch_size:
            db.bulk_save_objects(batch)
            db.flush()
            batch = []

    if batch:
        db.bulk_save_objects(batch)
        db.flush()

    log.info(f"Imported {count} student assessments")
    return count


def _import_student_vle(path: str, db: Session):
    """Import VLE interactions and aggregate into weekly activity."""
    df = pd.read_csv(path)
    df.columns = df.columns.str.strip()

    student_map = {s.student_id: s.id for s in db.query(Student).all()}

    # Bulk insert raw activity
    activity_count = 0
    batch = []
    batch_size = 1000

    for _, row in df.iterrows():
        sid = _safe_int(row.get("id_student"))
        if sid is None:
            continue
        db_sid = student_map.get(sid)
        if db_sid is None:
            continue

        activity = StudentActivity(
            student_id=db_sid,
            date=_safe_int(row.get("date")) or 0,
            activity_type=str(row.get("activity_type", "unknown")),
            clicks=_safe_int(row.get("sum_click")) or 0,
        )
        batch.append(activity)
        activity_count += 1

        if len(batch) >= batch_size:
            db.bulk_save_objects(batch)
            db.flush()
            batch = []

    if batch:
        db.bulk_save_objects(batch)
        db.flush()

    # Aggregate weekly activity
    weekly_count = _aggregate_weekly_activity(df, student_map, db)
    log.info(f"Imported {activity_count} VLE interactions, {weekly_count} weekly records")
    return activity_count, weekly_count


def _aggregate_weekly_activity(df: pd.DataFrame, student_map: dict, db: Session) -> int:
    """Aggregate VLE clicks into weekly buckets (7-day periods)."""
    df = df.copy()
    df["db_student_id"] = df["id_student"].apply(lambda x: student_map.get(_safe_int(x)))
    df = df.dropna(subset=["db_student_id"])
    df["db_student_id"] = df["db_student_id"].astype(int)
    df["date"] = pd.to_numeric(df["date"], errors="coerce").fillna(0).astype(int)
    df["week"] = (df["date"] // 7).astype(int)
    df["sum_click"] = pd.to_numeric(df.get("sum_click", 0), errors="coerce").fillna(0).astype(int)

    weekly_agg = df.groupby(["db_student_id", "week"]).agg(
        total_clicks=("sum_click", "sum"),
        login_count=("sum_click", "count"),
        active_days=("date", "nunique"),
    ).reset_index()

    count = 0
    batch = []
    for _, row in weekly_agg.iterrows():
        wa = WeeklyActivity(
            student_id=int(row["db_student_id"]),
            week=int(row["week"]),
            total_clicks=int(row["total_clicks"]),
            login_count=int(row["login_count"]),
            active_days=int(row["active_days"]),
            avg_session_clicks=float(row["total_clicks"]) / max(int(row["login_count"]), 1),
        )
        batch.append(wa)
        count += 1
        if len(batch) >= 500:
            db.bulk_save_objects(batch)
            db.flush()
            batch = []

    if batch:
        db.bulk_save_objects(batch)
        db.flush()

    return count


def _safe_int(val) -> Optional[int]:
    try:
        if pd.isna(val):
            return None
        return int(float(val))
    except (TypeError, ValueError):
        return None


def _safe_float(val) -> Optional[float]:
    try:
        if pd.isna(val):
            return None
        return float(val)
    except (TypeError, ValueError):
        return None


FIRST_NAMES = [
    "James", "Emma", "Oliver", "Sophie", "William", "Charlotte", "Noah", "Amelia",
    "Liam", "Isabella", "Ethan", "Mia", "Lucas", "Lily", "Mason", "Grace",
    "Logan", "Ella", "Aiden", "Scarlett", "Carter", "Aria", "Jackson", "Chloe",
    "Sebastian", "Luna", "Jack", "Penelope", "Owen", "Layla", "Samuel", "Nora",
    "Henry", "Zoe", "Alexander", "Hannah", "Daniel", "Ellie", "Matthew", "Avery",
]

LAST_NAMES = [
    "Smith", "Johnson", "Williams", "Jones", "Brown", "Davis", "Miller", "Wilson",
    "Moore", "Taylor", "Anderson", "Thomas", "Jackson", "White", "Harris", "Martin",
    "Thompson", "Garcia", "Martinez", "Robinson", "Clark", "Rodriguez", "Lewis", "Lee",
    "Walker", "Hall", "Allen", "Young", "Hernandez", "King", "Wright", "Lopez",
    "Hill", "Scott", "Green", "Adams", "Baker", "Gonzalez", "Nelson", "Carter",
]


def _generate_student_name(student_id: int) -> str:
    first = FIRST_NAMES[student_id % len(FIRST_NAMES)]
    last = LAST_NAMES[(student_id // len(FIRST_NAMES)) % len(LAST_NAMES)]
    return f"{first} {last}"
