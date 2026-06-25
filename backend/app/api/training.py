from fastapi import APIRouter, Depends, BackgroundTasks, HTTPException
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.core.security import require_roles, get_current_active_user
from app.services.ml_service import run_training_pipeline, get_latest_training_run
from app.core.logging import log

router = APIRouter(prefix="/training", tags=["Model Training"])


@router.post("/train")
async def trigger_training(
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user=Depends(require_roles("admin"))
):
    """Trigger model training in the background."""
    from app.db.models import ModelTrainingRun
    # Check if already running
    running = db.query(ModelTrainingRun).filter(
        ModelTrainingRun.status == "running"
    ).first()
    if running:
        return {"message": "Training already in progress", "run_id": running.id}

    background_tasks.add_task(_run_training, db)
    return {"message": "Model training started", "status": "running"}


@router.post("/trigger")
async def trigger_training_alias(
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    """Alias for /train endpoint (frontend compatibility)."""
    from app.db.models import ModelTrainingRun
    running = db.query(ModelTrainingRun).filter(
        ModelTrainingRun.status == "running"
    ).first()
    if running:
        return {"message": "Training already in progress", "run_id": running.id}
    background_tasks.add_task(_run_training, db)
    return {"message": "Model training started", "status": "running"}


@router.post("/train-sync")
async def trigger_training_sync(
    db: Session = Depends(get_db),
    current_user=Depends(require_roles("admin"))
):
    """Trigger model training synchronously (blocks until complete)."""
    try:
        result = run_training_pipeline(db)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/status")
async def training_status(
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    run = get_latest_training_run(db)
    if not run:
        return {"status": "not_started", "message": "No training runs found"}

    metrics = {}
    if run.accuracy is not None:
        metrics["accuracy"] = run.accuracy
    if run.precision is not None:
        metrics["precision"] = run.precision
    if run.recall is not None:
        metrics["recall"] = run.recall
    if run.f1_score is not None:
        metrics["f1_score"] = run.f1_score
    if run.num_students is not None:
        metrics["training_samples"] = run.num_students

    return {
        "id": run.id,
        "status": run.status,
        "metrics": metrics,
        "model_version": run.model_version,
        "error_message": run.error_message,
        "trained_at": run.completed_at.isoformat() if run.completed_at else None,
        "started_at": run.started_at.isoformat() if run.started_at else None,
    }


@router.get("/history")
async def training_history(
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user)
):
    from app.db.models import ModelTrainingRun
    runs = db.query(ModelTrainingRun).order_by(
        ModelTrainingRun.started_at.desc()
    ).limit(10).all()

    return [
        {
            "id": r.id,
            "status": r.status,
            "accuracy": r.accuracy,
            "f1_score": r.f1_score,
            "num_students": r.num_students,
            "model_version": r.model_version,
            "started_at": r.started_at.isoformat() if r.started_at else None,
        }
        for r in runs
    ]


async def _run_training(db: Session):
    try:
        from app.db.database import SessionLocal
        db2 = SessionLocal()
        run_training_pipeline(db2)
        db2.close()
    except Exception as e:
        log.error(f"Background training error: {e}")
