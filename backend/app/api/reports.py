from fastapi import APIRouter, Depends, Response, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
import csv
import io
import pandas as pd
from datetime import datetime
from typing import Optional, List, Any
from app.db.database import get_db
from app.db.models import Student, RiskPrediction, Intervention, Alert, Course, WeeklyActivity, StudentAssessment
from app.core.security import get_current_active_user

router = APIRouter(prefix="/reports", tags=["Reports"])


# ─────────────────────────────────────────
# 1. AT-RISK STUDENTS REPORT
# ─────────────────────────────────────────
@router.get("/at-risk/data")
async def get_at_risk_data(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """Retrieve At-Risk Students report data."""
    students = db.query(Student).all()
    data = []
    for s in students:
        pred = db.query(RiskPrediction).filter(
            RiskPrediction.student_id == s.id
        ).order_by(RiskPrediction.predicted_at.desc()).first()

        # If tutor role, only filter their assigned students
        is_tutor = current_user.role.value == "tutor" if hasattr(current_user.role, 'value') else current_user.role == "tutor"
        if is_tutor and s.advisor_id != current_user.id:
            continue

        risk_score = round(pred.risk_score * 100, 1) if pred else 0.0
        risk_cat = pred.risk_category.value if (pred and hasattr(pred.risk_category, 'value')) else (pred.risk_category if pred else "Low")
        
        # Determine main risk factor in plain English
        factor = "Normal activity"
        if pred and pred.top_factors:
            factors = [f.get("display_name", f.get("feature", "")) for f in pred.top_factors if f.get("impact") == "increases_risk"]
            if factors:
                factor = ", ".join(factors[:2])

        if risk_score >= 30:  # Only report Medium, High, or Critical risk
            data.append({
                "student_id": s.student_id,
                "name": s.name,
                "course": f"{s.course.code_module} {s.course.code_presentation}" if s.course else "Unknown",
                "engagement_score": round(s.engagement_score, 1),
                "risk_score": risk_score,
                "risk_category": risk_cat,
                "status": s.current_status,
                "primary_factor": factor
            })
    return data


@router.get("/at-risk/csv")
async def get_at_risk_csv(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    data = await get_at_risk_data(db, current_user)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Student ID", "Name", "Course", "Engagement Score", "Risk Score (%)", "Risk Category", "Status", "Primary Risk Factors"])
    for row in data:
        writer.writerow([
            row["student_id"], row["name"], row["course"], row["engagement_score"],
            row["risk_score"], row["risk_category"], row["status"], row["primary_factor"]
        ])
    output.seek(0)
    filename = f"at_risk_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/at-risk/excel")
async def get_at_risk_excel(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    data = await get_at_risk_data(db, current_user)
    df = pd.DataFrame(data) if data else pd.DataFrame(columns=["student_id", "name", "course", "engagement_score", "risk_score", "risk_category", "status", "primary_factor"])
    df.columns = ["Student ID", "Name", "Course", "Engagement Score", "Risk Score (%)", "Risk Category", "Status", "Primary Risk Factors"]
    
    output = io.BytesIO()
    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name='At-Risk Students')
    output.seek(0)
    filename = f"at_risk_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    return Response(
        content=output.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/at-risk/pdf")
async def get_at_risk_pdf(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    data = await get_at_risk_data(db, current_user)
    headers = ["Student ID", "Name", "Course", "Engagement Score", "Risk Score (%)", "Risk Category", "Status", "Primary Factors"]
    rows = []
    for r in data:
        rows.append([
            r["student_id"], r["name"], r["course"], r["engagement_score"],
            f"{r['risk_score']}%", r["risk_category"], r["status"], r["primary_factor"]
        ])
    filename = f"at_risk_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
    return _generate_pdf_report("At-Risk Students Retention Report", headers, rows, filename)


# ─────────────────────────────────────────
# 2. COURSE PERFORMANCE REPORT
# ─────────────────────────────────────────
@router.get("/course-performance/data")
async def get_course_perf_data(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """Retrieve Course Performance report data."""
    courses = db.query(Course).all()
    data = []
    for c in courses:
        students = db.query(Student).filter(Student.course_id == c.id).all()
        total_students = len(students)
        if total_students == 0:
            continue

        at_risk_count = 0
        critical_count = 0
        avg_engagement = 0.0
        avg_score = 0.0
        score_count = 0

        for s in students:
            pred = db.query(RiskPrediction).filter(
                RiskPrediction.student_id == s.id
            ).order_by(RiskPrediction.predicted_at.desc()).first()
            
            if pred:
                risk_cat = pred.risk_category.value if hasattr(pred.risk_category, 'value') else pred.risk_category
                if risk_cat in ["High", "Critical"]:
                    at_risk_count += 1
                if risk_cat == "Critical":
                    critical_count += 1

            avg_engagement += s.engagement_score

            # Assessment score
            sa_records = db.query(StudentAssessment).filter(StudentAssessment.student_id == s.id).all()
            for sa in sa_records:
                if sa.score is not None:
                    avg_score += sa.score
                    score_count += 1

        avg_engagement = avg_engagement / total_students
        avg_score = (avg_score / score_count) if score_count > 0 else 0.0
        retention_rate = round((total_students - critical_count) / total_students * 100, 1)

        data.append({
            "course_code": f"{c.code_module} {c.code_presentation}",
            "total_students": total_students,
            "at_risk_students": at_risk_count,
            "avg_engagement": round(avg_engagement, 1),
            "avg_score": round(avg_score, 1),
            "retention_rate": retention_rate
        })
    return data


@router.get("/course-performance/csv")
async def get_course_perf_csv(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    data = await get_course_perf_data(db, current_user)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Course", "Total Students", "At-Risk Students", "Avg Engagement", "Avg Score", "Retention Rate (%)"])
    for row in data:
        writer.writerow([
            row["course_code"], row["total_students"], row["at_risk_students"],
            row["avg_engagement"], row["avg_score"], row["retention_rate"]
        ])
    output.seek(0)
    filename = f"course_performance_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/course-performance/excel")
async def get_course_perf_excel(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    data = await get_course_perf_data(db, current_user)
    df = pd.DataFrame(data) if data else pd.DataFrame(columns=["course_code", "total_students", "at_risk_students", "avg_engagement", "avg_score", "retention_rate"])
    df.columns = ["Course", "Total Students", "At-Risk Students", "Avg Engagement Score", "Avg Assessment Score", "Retention Rate (%)"]
    
    output = io.BytesIO()
    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name='Course Performance')
    output.seek(0)
    filename = f"course_performance_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    return Response(
        content=output.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/course-performance/pdf")
async def get_course_perf_pdf(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    data = await get_course_perf_data(db, current_user)
    headers = ["Course", "Total Students", "At-Risk Students", "Avg Engagement", "Avg Score", "Retention Rate (%)"]
    rows = []
    for r in data:
        rows.append([
            r["course_code"], r["total_students"], r["at_risk_students"],
            r["avg_engagement"], r["avg_score"], f"{r['retention_rate']}%"
        ])
    filename = f"course_performance_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
    return _generate_pdf_report("Course Performance & Retention Analysis", headers, rows, filename)


# ─────────────────────────────────────────
# 3. INTERVENTION EFFECTIVENESS REPORT
# ─────────────────────────────────────────
@router.get("/intervention-effectiveness/data")
async def get_intervention_eff_data(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """Retrieve Intervention Effectiveness report data."""
    interventions = db.query(Intervention).all()
    data = []
    for i in interventions:
        # If tutor, filter for their own interventions
        is_tutor = current_user.role.value == "tutor" if hasattr(current_user.role, 'value') else current_user.role == "tutor"
        if is_tutor and i.advisor_id != current_user.id:
            continue

        risk_diff = "N/A"
        if i.risk_score_before is not None and i.risk_score_after is not None:
            risk_diff = f"{(i.risk_score_after - i.risk_score_before) * 100:+.1f}%"

        data.append({
            "id": i.id,
            "student_id": i.student.student_id if i.student else 0,
            "student_name": i.student.name if i.student else "Unknown",
            "advisor": i.advisor.name if i.advisor else "System",
            "type": i.intervention_type,
            "status": i.status.value if hasattr(i.status, 'value') else str(i.status),
            "risk_before": f"{i.risk_score_before * 100:.1f}%" if i.risk_score_before else "N/A",
            "risk_after": f"{i.risk_score_after * 100:.1f}%" if i.risk_score_after else "N/A",
            "risk_change": risk_diff,
            "scheduled_at": i.scheduled_at.strftime('%Y-%m-%d') if i.scheduled_at else ""
        })
    return data


@router.get("/intervention-effectiveness/csv")
async def get_intervention_eff_csv(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    data = await get_intervention_eff_data(db, current_user)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["ID", "Student ID", "Student Name", "Advisor", "Type", "Status", "Risk Before", "Risk After", "Change (%)", "Scheduled Date"])
    for row in data:
        writer.writerow([
            row["id"], row["student_id"], row["student_name"], row["advisor"],
            row["type"], row["status"], row["risk_before"], row["risk_after"],
            row["risk_change"], row["scheduled_at"]
        ])
    output.seek(0)
    filename = f"intervention_effectiveness_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/intervention-effectiveness/excel")
async def get_intervention_eff_excel(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    data = await get_intervention_eff_data(db, current_user)
    df = pd.DataFrame(data) if data else pd.DataFrame(columns=["id", "student_id", "student_name", "advisor", "type", "status", "risk_before", "risk_after", "risk_change", "scheduled_at"])
    df.columns = ["ID", "Student ID", "Student Name", "Advisor/Tutor", "Intervention Type", "Status", "Risk Before", "Risk After", "Risk Change (%)", "Scheduled Date"]
    
    output = io.BytesIO()
    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name='Intervention Stats')
    output.seek(0)
    filename = f"intervention_effectiveness_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    return Response(
        content=output.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/intervention-effectiveness/pdf")
async def get_intervention_eff_pdf(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    data = await get_intervention_eff_data(db, current_user)
    headers = ["ID", "Student ID", "Student Name", "Advisor", "Type", "Status", "Risk Before", "Risk After", "Change (%)", "Scheduled Date"]
    rows = []
    for r in data:
        rows.append([
            r["id"], r["student_id"], r["student_name"], r["advisor"],
            r["type"], r["status"], r["risk_before"], r["risk_after"],
            r["risk_change"], r["scheduled_at"]
        ])
    filename = f"intervention_effectiveness_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
    return _generate_pdf_report("Intervention Support Action Effectiveness Report", headers, rows, filename)


# ─────────────────────────────────────────
# 4. STUDENT PROGRESS REPORT
# ─────────────────────────────────────────
@router.get("/student-progress/data")
async def get_student_progress_data(
    student_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """Retrieve Student Progress report data for a specific student or cohort."""
    # If no student_id provided, default to first student in the advisor list or cohort
    is_tutor = current_user.role.value == "tutor" if hasattr(current_user.role, 'value') else current_user.role == "tutor"
    is_student = current_user.role.value == "student" if hasattr(current_user.role, 'value') else current_user.role == "student"

    target_student = None
    if is_student:
        target_student = db.query(Student).filter(Student.id == current_user.student_profile_id).first()
    elif student_id:
        target_student = db.query(Student).filter(Student.id == student_id).first()
        if is_tutor and target_student and target_student.advisor_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not authorized to access this student progress data")
    else:
        # Fallback to first student
        query = db.query(Student)
        if is_tutor:
            query = query.filter(Student.advisor_id == current_user.id)
        target_student = query.first()

    if not target_student:
        return []

    weekly = db.query(WeeklyActivity).filter(
        WeeklyActivity.student_id == target_student.id
    ).order_by(WeeklyActivity.week).all()

    data = []
    cumulative_clicks = 0
    for w in weekly:
        cumulative_clicks += w.total_clicks
        data.append({
            "student_id": target_student.student_id,
            "name": target_student.name,
            "week": w.week,
            "clicks": w.total_clicks,
            "logins": w.login_count,
            "active_days": w.active_days,
            "cumulative_clicks": cumulative_clicks
        })
    return data


@router.get("/student-progress/csv")
async def get_student_progress_csv(
    student_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    data = await get_student_progress_data(student_id, db, current_user)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Student ID", "Name", "Week", "Clicks", "Logins", "Active Days", "Cumulative Clicks"])
    for row in data:
        writer.writerow([
            row["student_id"], row["name"], row["week"], row["clicks"],
            row["logins"], row["active_days"], row["cumulative_clicks"]
        ])
    output.seek(0)
    filename = f"student_progress_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/student-progress/excel")
async def get_student_progress_excel(
    student_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    data = await get_student_progress_data(student_id, db, current_user)
    df = pd.DataFrame(data) if data else pd.DataFrame(columns=["student_id", "name", "week", "clicks", "logins", "active_days", "cumulative_clicks"])
    df.columns = ["Student ID", "Name", "Study Week", "VLE Clicks", "LMS Logins", "Active Days", "Cumulative LMS Clicks"]
    
    output = io.BytesIO()
    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name='Student Progress')
    output.seek(0)
    filename = f"student_progress_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    return Response(
        content=output.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/student-progress/pdf")
async def get_student_progress_pdf(
    student_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    data = await get_student_progress_data(student_id, db, current_user)
    headers = ["Student ID", "Name", "Week", "Clicks", "Logins", "Active Days", "Cumulative Clicks"]
    rows = []
    for r in data:
        rows.append([
            r["student_id"], r["name"], f"Week {r['week']}", r["clicks"],
            r["logins"], r["active_days"], r["cumulative_clicks"]
        ])
    filename = f"student_progress_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
    name_str = data[0]["name"] if data else ""
    title = f"Student Progress Timeline: {name_str}" if name_str else "Student Progress & Engagement Report"
    return _generate_pdf_report(title, headers, rows, filename)


# ─────────────────────────────────────────
# 5. LEGACY REPORTS SUMMARY
# ─────────────────────────────────────────
@router.get("/summary")
async def get_report_summary(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """Summary statistics for the reports page dashboard widgets."""
    is_tutor = current_user.role.value == "tutor" if hasattr(current_user.role, 'value') else current_user.role == "tutor"

    students_query = db.query(Student)
    interventions_query = db.query(Intervention)
    alerts_query = db.query(Alert)

    if is_tutor:
        students_query = students_query.filter(Student.advisor_id == current_user.id)
        interventions_query = interventions_query.filter(Intervention.advisor_id == current_user.id)
        # Alerts for assigned students
        tutor_students = db.query(Student).filter(Student.advisor_id == current_user.id).all()
        t_student_ids = [ts.id for ts in tutor_students]
        if t_student_ids:
            alerts_query = alerts_query.filter(Alert.student_id.in_(t_student_ids))
        else:
            alerts_query = alerts_query.filter(Alert.id == -1) # empty list

    total_students = students_query.count()
    total_interventions = interventions_query.count()
    completed_interventions = interventions_query.filter(Intervention.status == "completed").count()
    total_alerts = alerts_query.count()
    resolved_alerts = alerts_query.filter(Alert.is_resolved == True).count()

    # Intervention effectiveness
    effective = interventions_query.filter(
        Intervention.status == "completed",
        Intervention.risk_score_before.isnot(None),
        Intervention.risk_score_after.isnot(None),
        Intervention.risk_score_after < Intervention.risk_score_before
    ).count()

    return {
        "total_students": total_students,
        "total_interventions": total_interventions,
        "completed_interventions": completed_interventions,
        "intervention_completion_rate": round(
            completed_interventions / total_interventions * 100, 1
        ) if total_interventions > 0 else 0.0,
        "total_alerts": total_alerts,
        "resolved_alerts": resolved_alerts,
        "alert_resolution_rate": round(
            resolved_alerts / total_alerts * 100, 1
        ) if total_alerts > 0 else 0.0,
        "effective_interventions": effective,
        "intervention_effectiveness_rate": round(
            effective / completed_interventions * 100, 1
        ) if completed_interventions > 0 else 0.0,
    }


def _generate_pdf_report(title: str, headers: List[str], rows: List[List[Any]], filename: str) -> Response:
    import io
    from reportlab.lib.pagesizes import letter, landscape
    from reportlab.lib import colors
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    
    output = io.BytesIO()
    doc = SimpleDocTemplate(
        output,
        pagesize=landscape(letter),
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=36
    )
    
    story = []
    styles = getSampleStyleSheet()
    
    # Custom styles
    title_style = ParagraphStyle(
        'ReportTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=18,
        leading=22,
        textColor=colors.HexColor('#0F172A'),
        spaceAfter=6
    )
    
    subtitle_style = ParagraphStyle(
        'ReportSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica-Oblique',
        fontSize=10,
        leading=14,
        textColor=colors.HexColor('#475569'),
        spaceAfter=20
    )
    
    header_style = ParagraphStyle(
        'TableHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=11,
        textColor=colors.white
    )
    
    cell_style = ParagraphStyle(
        'TableCell',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=10,
        textColor=colors.HexColor('#334155')
    )
    
    story.append(Paragraph(title, title_style))
    subtitle_text = f"Generated on {datetime.now().strftime('%Y-%m-%d %H:%M:%S')} | Confidential Academic Document"
    story.append(Paragraph(subtitle_text, subtitle_style))
    
    table_data = []
    table_data.append([Paragraph(h, header_style) for h in headers])
    for r in rows:
        table_data.append([Paragraph(str(cell if cell is not None else '—'), cell_style) for cell in r])
        
    col_count = len(headers)
    col_width = 720.0 / col_count
    
    t = Table(table_data, colWidths=[col_width] * col_count)
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#4F46E5')),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.HexColor('#F8FAFC'), colors.white]),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
    ]))
    
    story.append(t)
    doc.build(story)
    
    output.seek(0)
    return Response(
        content=output.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
