# 🎓 Student Success Analytics & Retention Platform

> An enterprise-grade educational analytics platform that predicts student dropout risk, explains root causes, recommends interventions, and tracks their effectiveness — powered by machine learning and real-time analytics.

![Platform Preview](docs/preview.png)

---

## 🏗️ Architecture Overview

```
┌──────────────────────────────────────────────────────────────┐
│                      Frontend (React + Vite)                  │
│   Dashboard · Students · Alerts · Interventions · Analytics   │
│              Reports · Peer Groups · Model Training            │
└──────────────────────┬───────────────────────────────────────┘
                       │  REST API (Axios + JWT)
                       ▼
┌──────────────────────────────────────────────────────────────┐
│                  Backend (FastAPI + SQLAlchemy)                │
│   Auth · Dashboard · Students · Alerts · Interventions        │
│   Training · Analytics · Reports · Peer Groups · Upload        │
└──────────────────────┬───────────────────────────────────────┘
                       │
           ┌───────────┴─────────────┐
           ▼                         ▼
┌──────────────────┐     ┌──────────────────────────┐
│   PostgreSQL DB   │     │   ML Pipeline (sklearn +  │
│  (all app data)   │     │   XGBoost + SHAP)         │
└──────────────────┘     └──────────────────────────┘
```

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- **Node.js** 20+
- **Python** 3.11+
- **PostgreSQL** 16+ (or Docker)

---

### Option A: Docker Compose (Recommended)

```bash
# Clone and start everything
git clone <repo-url>
cd "Student Success Analytics & Retention Platform"

# Copy and configure environment
cp .env.example backend/.env

# Start all services
docker compose up --build

# Seed the database (in a new terminal)
docker exec ssarp_backend python -m scripts.create_demo_users
docker exec ssarp_backend python -m scripts.seed_demo_data
```

Frontend → http://localhost:80  
Backend API → http://localhost:8000  
API Docs → http://localhost:8000/docs

---

### Option B: Manual Setup

#### 1. Database
```bash
# Start PostgreSQL and create the database
createdb student_analytics
```

#### 2. Backend
```bash
cd backend

# Create virtual environment
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # Linux/Mac

# Install dependencies
pip install -r requirements.txt

# Configure environment
copy .env.example .env
# Edit .env and set DATABASE_URL

# Run backend
uvicorn app.main:app --reload --port 8000
```

#### 3. Seed Data
```bash
# Still in backend/ with venv active
python -m scripts.create_demo_users
python -m scripts.seed_demo_data
```

#### 4. Frontend
```bash
cd frontend
npm install
npm run dev
```

Frontend → http://localhost:5173  
Backend API → http://localhost:8000/docs

---

## 🔐 Demo Credentials

| Role    | Email                       | Password     |
|---------|-----------------------------|--------------|
| Admin   | admin@university.edu        | admin123     |
| Advisor | advisor@university.edu      | advisor123   |
| Tutor   | tutor@university.edu        | tutor123     |

---

## ✨ Features

### 📊 Dashboard
- Real-time KPI cards: total students, high-risk count, pending interventions, avg engagement
- Risk distribution donut chart
- Weekly engagement trend
- Course performance comparison
- At-risk student quick list

### 👥 Student Management
- Paginated, searchable, sortable student table
- Risk category filtering
- Detailed student profile with:
  - Risk score gauge + trend history
  - SHAP explainability chart (which factors drive risk)
  - Weekly activity timeline
  - Assessment score history
  - Intervention log
  - Peer group membership

### 🚨 Alerts System
- Automated risk-change alerts
- Severity levels: Low / Medium / High / Critical
- One-click resolve
- Unread badge counter

### 🛠️ Interventions
- Create, schedule, complete, cancel interventions
- Track risk score before/after intervention
- Filter by status and type
- Success rate metrics

### 📈 Analytics
- Risk cohort breakdown
- Intervention effectiveness by type
- Engagement heatmap by week
- Assessment score distribution
- Course-level comparison
- Dropout risk trend over time

### 📋 Reports
- Generate PDF/CSV reports (at-risk cohort, intervention summary, engagement analysis)
- Download report files

### 👫 Peer Groups
- Auto-generated student cohorts
- Compare individual vs. peer group metrics

### 🤖 Model Training
- Trigger retraining from the UI (admin only)
- Real-time training progress
- Performance metrics display (accuracy, F1, precision, recall)
- Training history log

### 📤 Data Upload
- Upload CSV files for students, assessments, activity data
- Validation and row-level error reporting
- Supports OULAD dataset format

---

## 🧠 ML Pipeline

### Algorithm
Ensemble model combining:
- **XGBoost** gradient boosting classifier
- **RandomForest** as a secondary estimator
- Soft voting ensemble for final probability

### Features Used
| Feature | Description |
|---------|-------------|
| `total_clicks` | Total VLE interactions |
| `avg_weekly_clicks` | Average interactions per week |
| `avg_score` | Mean assessment score |
| `min_score` | Lowest assessment score |
| `missing_assessments` | Count of unsubmitted assessments |
| `num_of_prev_attempts` | Previous course attempts |
| `studied_credits` | Enrolled credit load |
| `age_band_enc` | Age group (encoded) |
| `highest_education_enc` | Education level (encoded) |
| `imd_band_enc` | Deprivation index (encoded) |
| `disability_enc` | Disability status |
| `engagement_score` | Composite engagement metric |

### Explainability
SHAP (SHapley Additive exPlanations) values are computed for each prediction and displayed as a waterfall bar chart in the student profile, showing which features most contributed to the risk score.

### Risk Categories
| Category | Risk Score |
|----------|------------|
| Low      | 0–25%      |
| Medium   | 25–50%     |
| High     | 50–75%     |
| Critical | 75–100%    |

---

## 📁 Project Structure

```
Student Success Analytics & Retention Platform/
├── backend/
│   ├── app/
│   │   ├── api/             # FastAPI route handlers
│   │   │   ├── auth.py
│   │   │   ├── dashboard.py
│   │   │   ├── students.py
│   │   │   ├── alerts.py
│   │   │   ├── interventions.py
│   │   │   ├── analytics.py
│   │   │   ├── training.py
│   │   │   ├── reports.py
│   │   │   ├── peer_groups.py
│   │   │   └── upload.py
│   │   ├── core/            # Config, security, logging
│   │   ├── db/              # SQLAlchemy models & session
│   │   ├── ml/              # ML pipeline, feature engineering, SHAP
│   │   ├── services/        # Business logic layer
│   │   └── main.py
│   ├── scripts/
│   │   ├── seed_demo_data.py
│   │   └── create_demo_users.py
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Badges/      # Risk & status badges
│   │   │   ├── Cards/       # StatCard, GlassCard
│   │   │   ├── Charts/      # Recharts wrappers
│   │   │   ├── Layout/      # Sidebar, Topbar, Layout
│   │   │   ├── SHAP/        # SHAP waterfall chart
│   │   │   └── Tables/      # DataTable + Pagination
│   │   ├── pages/           # All route pages
│   │   ├── services/        # Axios API client
│   │   ├── store/           # Zustand auth state
│   │   └── types/           # TypeScript interfaces
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 🔌 API Reference

Interactive docs available at: `http://localhost:8000/docs`

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/login` | Authenticate user |
| GET | `/api/v1/auth/me` | Get current user |
| GET | `/api/v1/dashboard/stats` | Platform KPIs |
| GET | `/api/v1/dashboard/risk-distribution` | Risk category counts |
| GET | `/api/v1/students` | Paginated student list |
| GET | `/api/v1/students/{id}` | Full student profile |
| GET | `/api/v1/alerts` | Alert list with filters |
| POST | `/api/v1/alerts/{id}/resolve` | Resolve an alert |
| GET | `/api/v1/interventions` | Intervention list |
| POST | `/api/v1/interventions` | Create intervention |
| PATCH | `/api/v1/interventions/{id}` | Update intervention |
| GET | `/api/v1/analytics/risk-cohort` | Cohort risk breakdown |
| GET | `/api/v1/analytics/intervention-effectiveness` | Effectiveness by type |
| POST | `/api/v1/training/trigger` | Start model retraining |
| GET | `/api/v1/training/status` | Training run status |
| POST | `/api/v1/upload` | Upload CSV data |
| POST | `/api/v1/reports/generate` | Generate report |

---

## 🌐 Environment Variables

Copy `.env.example` to `backend/.env` and configure:

```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/student_analytics
SECRET_KEY=your-super-secret-key-minimum-32-characters
ACCESS_TOKEN_EXPIRE_MINUTES=480
MODEL_PATH=./models
UPLOAD_DIR=./uploads
BACKEND_CORS_ORIGINS=["http://localhost:5173","http://localhost:3000"]
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend Framework | React 19 + TypeScript |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| Charts | Recharts |
| State Management | Zustand |
| HTTP Client | Axios |
| Backend Framework | FastAPI |
| ORM | SQLAlchemy 2.0 |
| Database | PostgreSQL 16 |
| ML | scikit-learn + XGBoost + SHAP |
| Authentication | JWT (python-jose) |
| Server | Uvicorn |
| Container | Docker + Docker Compose |
| Production Serving | Nginx |

---

## 📄 License

MIT © University Analytics Platform
