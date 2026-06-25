from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager

from app.core.config import settings
from app.core.logging import log
from app.db.database import create_tables
from app.api import auth, dashboard, students, upload, training, alerts, interventions, peer_groups, reports, analytics, users, meetings, messages, notifications


@asynccontextmanager
async def lifespan(app: FastAPI):
    log.info(f"Starting {settings.APP_NAME}")
    create_tables()
    log.info("Database tables created/verified")
    yield
    log.info("Shutting down")


app = FastAPI(
    title=settings.APP_NAME,
    description="Enterprise-grade Student Success Analytics & Retention Platform API",
    version="1.0.0",
    lifespan=lifespan,
)

# ─── CORS ────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── ROUTERS ─────────────────────────────────────────────
app.include_router(auth.router, prefix="/api/v1")
app.include_router(dashboard.router, prefix="/api/v1")
app.include_router(students.router, prefix="/api/v1")
app.include_router(upload.router, prefix="/api/v1")
app.include_router(training.router, prefix="/api/v1")
app.include_router(alerts.router, prefix="/api/v1")
app.include_router(interventions.router, prefix="/api/v1")
app.include_router(peer_groups.router, prefix="/api/v1")
app.include_router(reports.router, prefix="/api/v1")
app.include_router(analytics.router, prefix="/api/v1")
app.include_router(users.router, prefix="/api/v1")
app.include_router(meetings.router, prefix="/api/v1")
app.include_router(messages.router, prefix="/api/v1")
app.include_router(notifications.router, prefix="/api/v1")


# ─── GLOBAL EXCEPTION HANDLER ────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    log.error(f"Unhandled exception: {exc}")
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred"},
    )


@app.get("/")
async def root():
    return {
        "name": settings.APP_NAME,
        "version": "1.0.0",
        "status": "running",
        "docs": "/docs",
    }


@app.get("/health")
async def health_check():
    return {"status": "healthy"}
