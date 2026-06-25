from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List
from app.db.database import get_db
from app.core.security import require_roles
from app.services.data_ingestion import process_uploaded_files
from app.services.ml_service import run_training_pipeline, get_latest_training_run
from app.services.alert_service import generate_alerts_for_all_students
from app.core.logging import log

router = APIRouter(prefix="/upload", tags=["Data Upload"])


@router.post("/dataset")
async def upload_dataset(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...),
    auto_train: bool = True,
    db: Session = Depends(get_db),
    current_user=Depends(require_roles("admin"))
):
    """
    Upload OULAD CSV files. Validates, cleans, and imports into the database.
    Optionally triggers model training automatically.
    """
    if not files:
        raise HTTPException(status_code=400, detail="No files provided")

    log.info(f"Upload request from {current_user.email}: {[f.filename for f in files]}")

    try:
        result = await process_uploaded_files(files, db)
        # Create dataset processed notification for all admins
        from app.db.models import Notification, User
        admins = db.query(User).filter(User.role == "admin").all()
        for admin in admins:
            db.add(Notification(
                user_id=admin.id,
                title="Dataset Ingestion Complete",
                message=f"Ingestion finished successfully. Files processed: {', '.join(result.get('files_processed', []))}.",
                notification_type="dataset_processed",
                is_read=False
            ))
        db.commit()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")

    if auto_train:
        background_tasks.add_task(_train_and_alert, db)

    return result


async def _train_and_alert(db: Session):
    """Background task: train model and generate alerts after upload."""
    try:
        from app.db.database import SessionLocal
        db2 = SessionLocal()
        log.info("Background: starting model training after upload")
        run_training_pipeline(db2)
        generate_alerts_for_all_students(db2)
        db2.close()
    except Exception as e:
        log.error(f"Background training failed: {e}")
