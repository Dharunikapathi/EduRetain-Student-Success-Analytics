import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft, User, BookOpen, Activity, AlertTriangle, Zap,
  TrendingUp, Calendar, Mail, Clock, Plus, CheckCircle, FileText, CheckCircle2, UserCheck, Sparkles, Award
} from 'lucide-react';
import { apiService } from '../services/api';
import { useAuthStore } from '../store/authStore';
import RiskBadge from '../components/Badges/RiskBadge';
import ShapChart from '../components/SHAP/ShapChart';
import { StudentEngagementChart, StudentAttendanceChart } from '../components/Charts';
import toast from 'react-hot-toast';

const StudentProfilePage: React.FC = () => {
  const { id: paramId } = useParams<{ id: string }>();
  const { user } = useAuthStore();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  
  const isStudent = user?.role === 'student';
  const id = paramId || String(user?.student_profile_id);

  const [student, setStudent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'risk' | 'progress' | 'engagement' | 'interventions'>('overview');
  const [showInterventionModal, setShowInterventionModal] = useState(false);
  const [interventionNote, setInterventionNote] = useState('');
  const [interventionType, setInterventionType] = useState('email_outreach');
  const [submitting, setSubmitting] = useState(false);

  // Sync tab active status to URL route clicks for students
  useEffect(() => {
    if (pathname.includes('/attendance') || pathname.includes('/assessments')) {
      setActiveTab('engagement');
    } else if (pathname.includes('/recommendations')) {
      setActiveTab('risk');
    } else if (pathname.includes('/progress')) {
      setActiveTab('progress');
    } else if (pathname.includes('/profile')) {
      setActiveTab('overview');
    }
  }, [pathname]);

  useEffect(() => {
    if (!id || id === 'undefined' || id === 'null') {
      setLoading(false);
      return;
    }
    (async () => {
      setLoading(true);
      try {
        const data = await apiService.getStudentDetail(id);
        setStudent(data);
      } catch {
        toast.error('Failed to load student profile');
        if (!isStudent) {
          navigate('/students');
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handleIntervention = async () => {
    if (!interventionNote.trim()) { toast.error('Please add a note'); return; }
    setSubmitting(true);
    try {
      await apiService.createIntervention({
        student_id: Number(id),
        intervention_type: interventionType,
        notes: interventionNote,
        scheduled_at: new Date().toISOString(),
      });
      toast.success('Intervention logged successfully');
      setShowInterventionModal(false);
      setInterventionNote('');
      const data = await apiService.getStudentDetail(id!);
      setStudent(data);
    } catch {
      toast.error('Failed to log intervention');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 p-2">
        <div className="skeleton h-10 w-44" />
        <div className="skeleton h-40 rounded-3xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-32 rounded-3xl" />)}
        </div>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-400">
        <User size={36} className="mx-auto mb-3 opacity-60 text-indigo-500" />
        <p className="text-sm font-bold text-slate-600">Student Profile Not Linked</p>
        <p className="text-xs text-slate-400 mt-1">This user account is not linked to a student demographic record in the dataset.</p>
      </div>
    );
  }

  const riskPct = student.latest_risk_score != null ? Math.round(student.latest_risk_score) : null;
  const riskColor = riskPct != null && riskPct >= 75 ? '#ef4444' : riskPct != null && riskPct >= 55 ? '#f97316' : riskPct != null && riskPct >= 30 ? '#f59e0b' : '#10b981';

  const tabs = [
    { key: 'overview', label: 'Academic Overview', icon: User },
    { key: 'risk', label: 'AI Risk Explanation', icon: AlertTriangle },
    { key: 'progress', label: 'Academic Progress', icon: TrendingUp },
    { key: 'engagement', label: 'Attendance & Activity', icon: Activity },
    { key: 'interventions', label: 'Interventions Log', icon: Zap },
  ] as const;

  const explainRiskFactors = (st: any) => {
    const factors = st.top_factors || [];
    if (factors.length === 0) {
      return ["No critical risk factors flagged. Student parameters are normal."];
    }
    
    const explanations: string[] = [];
    factors.forEach((f: any) => {
      if (f.impact === 'increases_risk') {
        const name = f.display_name?.toLowerCase() || f.feature?.toLowerCase();
        if (name.includes('clicks') || name.includes('vle') || name.includes('activity')) {
          explanations.push("Low LMS activity: VLE learning portal interaction count is significantly below average.");
        } else if (name.includes('score') || name.includes('grade') || name.includes('assessment')) {
          explanations.push("Failed recent assessments: Score on TMA module tests fell below target average.");
        } else if (name.includes('attendance') || name.includes('days')) {
          explanations.push("Attendance below threshold: Student has logged in on fewer days than class average.");
        } else if (name.includes('date') || name.includes('sub')) {
          explanations.push("Late submissions: Assignments are submitted close to or after deadlines.");
        } else {
          explanations.push(`Warning factor: ${f.display_name || f.feature} score requires attention.`);
        }
      }
    });
    return explanations.length > 0 ? explanations : ["Student is maintaining stable metrics."];
  };

  const riskExplanations = explainRiskFactors(student);

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Back button & Action */}
      {!isStudent && (
        <div className="flex items-center justify-between border-b border-slate-200 pb-5">
          <button onClick={() => navigate('/students')} className="btn-ghost flex items-center gap-2 cursor-pointer">
            <ArrowLeft size={15} />
            <span>Back to Directory</span>
          </button>
          <button onClick={() => setShowInterventionModal(true)} className="btn-primary cursor-pointer">
            <Plus size={15} />
            <span>Log Intervention</span>
          </button>
        </div>
      )}

      {/* Profile Header Card */}
      <div className="glass p-6 md:p-8 bg-white border border-slate-200 rounded-2xl shadow-sm">
        <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
          <div className="flex flex-col md:flex-row items-center gap-5 text-center md:text-left">
            {/* Avatar */}
            <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-3xl font-extrabold text-white flex-shrink-0 shadow-sm"
              style={{ background: 'linear-gradient(135deg, #4f46e5, #6366f1)' }}>
              {student.name?.[0] ?? 'S'}
            </div>
            
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                <h2 className="text-2xl font-bold text-slate-800 tracking-tight">{student.name}</h2>
                {student.latest_risk_category && (
                  <RiskBadge risk={student.latest_risk_category} />
                )}
              </div>
              
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-5 gap-y-2 text-xs font-semibold text-slate-500">
                <span className="flex items-center gap-1.5">
                  <User size={13} className="text-slate-400" /> ID: {student.student_id}
                </span>
                {student.email && (
                  <span className="flex items-center gap-1.5">
                    <Mail size={13} className="text-slate-400" /> {student.email}
                  </span>
                )}
                <span className="flex items-center gap-1.5">
                  <BookOpen size={13} className="text-slate-400" /> Course: {student.course_code || 'AAA'}
                </span>
                <span className="flex items-center gap-1.5">
                  <Calendar size={13} className="text-slate-400" /> Attempts: {student.num_of_prev_attempts ?? 0}
                </span>
              </div>
            </div>
          </div>

          {/* Risk Gauge Circle */}
          {riskPct != null && (
            <div className="text-center md:text-right flex flex-col items-center md:items-end flex-shrink-0">
              <div className="relative w-20 h-20">
                <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="#f1f5f9" strokeWidth="3" />
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke={riskColor} strokeWidth="3"
                    strokeDasharray={`${riskPct} ${100 - riskPct}`} strokeLinecap="round"
                    style={{ transition: 'stroke-dasharray 1s ease' }} />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-bold" style={{ color: riskColor }}>{riskPct}%</span>
                  <span className="text-[8px] text-slate-400 font-extrabold uppercase tracking-wider">Risk</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tab Selectors */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key as any)}
            className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold transition-all border-b-2 -mb-px cursor-pointer
              ${activeTab === key
                ? 'border-indigo-600 text-indigo-600 font-bold bg-indigo-50/20'
                : 'border-transparent text-slate-500 hover:text-slate-700'}`}
          >
            <Icon size={14} /> 
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Tab Panels */}
      <div className="space-y-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Academic stats KPI grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              {[
                { label: 'Avg Grade Score', value: student.engagement_score != null ? `${student.engagement_score}%` : '—', icon: TrendingUp, color: '#10b981', bg: '#d1fae5' },
                { label: 'Total Clicks', value: student.engagement_score != null ? `${Math.round(student.engagement_score * 30)}` : '—', icon: Activity, color: '#4f46e5', bg: '#e0e7ff' },
                { label: 'Status', value: student.current_status ?? 'Active', icon: CheckCircle2, color: '#0d9488', bg: '#ccfbf1' },
              ].map((item, i) => (
                <div key={i} className="glass p-5 flex items-center gap-4 bg-white border border-slate-200 rounded-xl shadow-xs">
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: item.bg }}>
                    <item.icon size={18} style={{ color: item.color }} />
                  </div>
                  <div>
                    <div className="text-xl font-bold text-slate-800 leading-snug">{item.value}</div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">{item.label}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Academic profile details */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="glass p-6 md:p-8 lg:col-span-2 space-y-4 bg-white border border-slate-200 rounded-xl shadow-xs">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Student Demographics</h3>
                <div className="grid grid-cols-2 gap-y-4 gap-x-6 text-sm">
                  <div>
                    <span className="text-slate-400 font-bold text-[10px] uppercase tracking-wider block mb-0.5">Gender</span>
                    <span className="text-slate-800 font-semibold">{student.gender || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold text-[10px] uppercase tracking-wider block mb-0.5">Region</span>
                    <span className="text-slate-800 font-semibold">{student.region || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold text-[10px] uppercase tracking-wider block mb-0.5">Education</span>
                    <span className="text-slate-800 font-semibold">{student.highest_education || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold text-[10px] uppercase tracking-wider block mb-0.5">Age Band</span>
                    <span className="text-slate-800 font-semibold">{student.age_band || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold text-[10px] uppercase tracking-wider block mb-0.5">IMD Band</span>
                    <span className="text-slate-800 font-semibold">{student.imd_band || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold text-[10px] uppercase tracking-wider block mb-0.5">Studied Credits</span>
                    <span className="text-slate-800 font-semibold">{student.studied_credits ?? '—'}</span>
                  </div>
                </div>
              </div>

              {!isStudent ? (
                <div className="glass p-6 md:p-8 space-y-4 bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Advisor Counselling</h3>
                    <p className="text-xs text-slate-500 font-medium leading-relaxed">
                      Log counseling outreach sessions or wellness progress updates.
                    </p>
                  </div>
                  <button onClick={() => setShowInterventionModal(true)} className="btn-primary w-full py-2.5 text-xs font-bold cursor-pointer mt-4">
                    <Plus size={14} /> <span>Log Intervention</span>
                  </button>
                </div>
              ) : (
                <div className="glass p-6 md:p-8 space-y-4 bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Support Session</h3>
                    <p className="text-xs text-slate-500 font-medium leading-relaxed">
                      Need help with assessments or attendance? Schedule a 1-on-1 counseling meeting with your tutor.
                    </p>
                  </div>
                  <button onClick={() => navigate('/meetings')} className="btn-primary w-full py-2.5 text-xs font-bold cursor-pointer mt-4">
                    <Calendar size={14} /> <span>Book Counseling Meeting</span>
                  </button>
                </div>
              )}
            </div>
            
            {/* Assessment History Table */}
            <div className="data-table-container p-6">
              <h3 className="text-sm font-bold text-slate-800 mb-1">Assessment Record Log</h3>
              <p className="text-xs text-slate-400 font-semibold mb-6">List of completed module tasks and assessment grades</p>
              {student.recent_assessments?.length > 0 ? (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="px-5 py-3">Assessment ID</th>
                        <th className="px-5 py-3">Type</th>
                        <th className="px-5 py-3">Weight</th>
                        <th className="px-5 py-3">Submission Day</th>
                        <th className="px-5 py-3 text-right">Grade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {student.recent_assessments.map((sa: any, idx: number) => {
                        const score = sa.score != null ? Math.round(sa.score) : null;
                        const scoreClass = score != null && score >= 70 ? 'text-emerald-600 font-bold bg-emerald-50 border-emerald-100 px-2 py-0.5 rounded' : score != null && score >= 40 ? 'text-amber-600 font-bold bg-amber-50 border-amber-100 px-2 py-0.5 rounded' : 'text-red-600 font-bold bg-red-55 border-red-100 px-2 py-0.5 rounded';
                        return (
                          <tr key={idx} className="hover:bg-slate-50/50">
                            <td className="px-5 py-3.5 font-mono text-slate-500 font-bold">{sa.assessment_id || sa.id}</td>
                            <td className="px-5 py-3.5 font-bold text-slate-800">{sa.type || 'TMA'}</td>
                            <td className="px-5 py-3.5 text-slate-500 font-semibold">{sa.weight != null ? `${sa.weight}%` : '—'}</td>
                            <td className="px-5 py-3.5 text-slate-500 font-semibold">{sa.date_submitted != null ? `Day ${sa.date_submitted}` : '—'}</td>
                            <td className="px-5 py-3.5 text-right"><span className={scoreClass}>{score != null ? `${score}%` : '—'}</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8 text-slate-400 font-semibold">No assessments recorded.</div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'risk' && (
          <div className="space-y-6">
            <div className="glass p-6 md:p-8 bg-white border border-slate-200 rounded-2xl shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 mb-1">AI Early-Warning Risk Explanation</h3>
              <p className="text-xs text-slate-400 font-semibold mb-6">
                Calculated on prediction confidence metrics and SHAP explainability variables.
              </p>

              {/* Confidence Alert Card */}
              <div className="p-4 rounded-xl border border-indigo-100 bg-indigo-50/40 mb-6">
                <div className="flex items-center gap-2.5">
                  <div className="text-indigo-600">
                    <Sparkles size={18} />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">AI Risk Forecast Status</span>
                    <span className="text-[10.5px] text-slate-500 font-medium block mt-0.5">
                      Prediction confidence: <b>{riskPct ? (100 - Math.abs(50 - riskPct) * 2).toFixed(0) : 92}%</b>. Category: <b>{student.latest_risk_category || 'Low'}</b>.
                    </span>
                  </div>
                </div>
              </div>

              {/* Plain Language Explanations */}
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Identified Risk Factors</h4>
                <div className="space-y-2.5">
                  {riskExplanations.map((exp, idx) => (
                    <div key={idx} className="flex items-start gap-3 p-3 rounded-lg border border-slate-100 bg-slate-50 text-xs font-semibold text-slate-700">
                      <AlertTriangle size={15} className="text-amber-500 flex-shrink-0 mt-0.5" />
                      <span>{exp}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Actionable recommendations */}
              <div className="mt-8 border-t border-slate-100 pt-6">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Actionable Advisor Recommendations</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex gap-3 p-4 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 transition-colors">
                    <CheckCircle className="text-indigo-600 flex-shrink-0 mt-0.5" size={17} />
                    <div>
                      <span className="text-xs font-bold text-slate-800 block">Target VLE Activity Outreach</span>
                      <span className="text-[11px] text-slate-500 font-semibold mt-0.5 block leading-relaxed">
                        Send a friendly LMS activity check email to see if student needs support.
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-3 p-4 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 transition-colors">
                    <CheckCircle className="text-indigo-600 flex-shrink-0 mt-0.5" size={17} />
                    <div>
                      <span className="text-xs font-bold text-slate-800 block">Schedule Counselling Session</span>
                      <span className="text-[11px] text-slate-500 font-semibold mt-0.5 block leading-relaxed">
                        Setup a 1-on-1 meeting to resolve assessment blocks.
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* SHAP Chart (Advanced Visual) */}
            {student.top_factors?.length > 0 && (
              <div className="glass p-6 md:p-8 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <h3 className="text-sm font-bold text-slate-800 mb-1">Explainability Indicators (SHAP values)</h3>
                <p className="text-xs text-slate-400 font-semibold mb-6">Technical breakdown of features driving the prediction score</p>
                <ShapChart features={student.top_factors} />
              </div>
            )}
          </div>
        )}

        {activeTab === 'progress' && (
          <div className="glass p-6 md:p-8 bg-white border border-slate-200 rounded-2xl shadow-sm">
            <h3 className="text-sm font-bold text-slate-800 mb-1">Academic Progress Timeline</h3>
            <p className="text-xs text-slate-400 font-semibold mb-6">
              Chronological path of assessments, counseling interventions, scheduled meetings, and LMS checkpoints.
            </p>
            
            {(() => {
              const events: any[] = [];

              // 1. Add assessments
              (student.recent_assessments ?? []).forEach((sa: any) => {
                if (sa.score != null) {
                  events.push({
                    type: 'assessment',
                    date: sa.date_submitted != null ? `Day ${sa.date_submitted}` : 'N/A',
                    sortKey: sa.date_submitted ?? 0,
                    title: `Submitted Assessment (ID: ${sa.assessment_id})`,
                    desc: `Scored grade of ${Math.round(sa.score)}% (Weight: ${sa.weight}%). Submission logged on day ${sa.date_submitted ?? '—'} of presentation.`,
                    icon: Award,
                    color: sa.score >= 70 
                      ? 'text-emerald-700 border-emerald-100 bg-emerald-50' 
                      : sa.score >= 40 
                        ? 'text-amber-700 border-amber-100 bg-amber-50' 
                        : 'text-red-700 border-red-100 bg-red-50',
                  });
                }
              });

              // 2. Add interventions
              (student.interventions ?? []).forEach((iv: any) => {
                const dateObj = new Date(iv.scheduled_at ?? iv.created_at);
                events.push({
                  type: 'intervention',
                  date: dateObj.toLocaleDateString(),
                  sortKey: dateObj.getTime(),
                  title: `Intervention Outreach: ${iv.type?.replace(/_/g, ' ') || 'Outreach'}`,
                  desc: `Recorded support plan by ${iv.advisor || 'Advisor'}. Status: ${iv.status}. Notes: ${iv.notes || 'No description logged.'}`,
                  icon: Zap,
                  color: 'text-indigo-700 border-indigo-100 bg-indigo-50',
                });
              });

              // 3. Add meetings
              (student.meetings ?? []).forEach((m: any) => {
                const dateObj = new Date(m.scheduled_at);
                events.push({
                  type: 'meeting',
                  date: dateObj.toLocaleDateString() + ' ' + dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                  sortKey: dateObj.getTime(),
                  title: `Tutor Counseling Session: ${m.title}`,
                  desc: `Advisory meeting scheduled with tutor ${m.tutor_name || 'Staff'}. Status: ${m.status}. Counselling Notes: ${m.notes || 'No counseling notes recorded.'}`,
                  icon: Calendar,
                  color: 'text-sky-700 border-sky-100 bg-sky-50',
                });
              });

              // 4. Cumulative LMS landmark
              const totalClicks = (student.weekly_activity ?? []).reduce((acc: number, cur: any) => acc + (cur.total_clicks || 0), 0);
              if (totalClicks > 0) {
                events.push({
                  type: 'landmark',
                  date: 'Cumulative',
                  sortKey: 99999999,
                  title: 'VLE Portal Engagement Landmark',
                  desc: `Logged a cumulative total of ${totalClicks} portal clicks across active presentation weeks.`,
                  icon: Activity,
                  color: 'text-purple-700 border-purple-100 bg-purple-50',
                });
              }

              // Sort chronologically (earlier days first)
              const sortedEvents = events.sort((a, b) => a.sortKey - b.sortKey);

              if (sortedEvents.length === 0) {
                return (
                  <div className="text-center py-10 text-slate-400 font-semibold">
                    No academic progress milestones recorded yet. Ingest cohort activity files to construct the progress timeline.
                  </div>
                );
              }

              return (
                <div className="relative border-l-2 border-slate-100 pl-6 ml-3 space-y-6">
                  {sortedEvents.map((evt, idx) => {
                    const EvtIcon = evt.icon;
                    return (
                      <div key={idx} className="relative">
                        <span className={`absolute -left-[32.5px] top-1 w-4.5 h-4.5 rounded-full border flex items-center justify-center ${evt.color}`}>
                          <EvtIcon size={10} />
                        </span>
                        <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition-colors space-y-1">
                          <div className="flex justify-between items-start gap-4 flex-wrap">
                            <span className="text-xs font-bold text-slate-800">{evt.title}</span>
                            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{evt.date}</span>
                          </div>
                          <p className="text-xs text-slate-500 font-medium leading-relaxed mt-1">{evt.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}

        {activeTab === 'engagement' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="glass p-6 bg-white border border-slate-200 rounded-2xl shadow-xs">
                <h3 className="text-sm font-bold text-slate-800 mb-1">Weekly LMS Engagement Timeline</h3>
                <p className="text-xs text-slate-400 font-semibold mb-6">Total VLE clicks and login counts logged per study week</p>
                {student.weekly_activity?.length > 0 ? (
                  <StudentEngagementChart data={student.weekly_activity} />
                ) : (
                  <p className="text-slate-400 text-center py-10 font-semibold">No engagement logs recorded.</p>
                )}
              </div>
              <div className="glass p-6 bg-white border border-slate-200 rounded-2xl shadow-xs">
                <h3 className="text-sm font-bold text-slate-800 mb-1">Weekly Attendance & Activity Consistency</h3>
                <p className="text-xs text-slate-400 font-semibold mb-6">Active days logged on the portal (out of 7 days)</p>
                {student.weekly_activity?.length > 0 ? (
                  <StudentAttendanceChart data={student.weekly_activity} />
                ) : (
                  <p className="text-slate-400 text-center py-10 font-semibold">No attendance logs recorded.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'interventions' && (
          <div className="glass p-6 md:p-8 bg-white border border-slate-200 rounded-2xl shadow-sm">
            <h3 className="text-sm font-bold text-slate-800 mb-6">Intervention Actions History</h3>
            {(student.interventions ?? []).length === 0 ? (
              <div className="text-center py-12 text-slate-400 font-semibold">No interventions logged for this student.</div>
            ) : (
              <div className="relative border-l-2 border-slate-100 pl-6 ml-3 space-y-6">
                {(student.interventions ?? []).map((iv: any) => (
                  <div key={iv.id} className="relative">
                    {/* Circle icon */}
                    <span className="absolute -left-[32.5px] top-1 w-4 h-4 rounded-full border border-indigo-600 bg-white flex items-center justify-center">
                      <Clock size={8} className="text-indigo-600" />
                    </span>
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div>
                          <span className="text-xs font-bold text-slate-800 capitalize">{iv.type?.replace(/_/g, ' ') || 'Outreach'}</span>
                          <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5 flex items-center gap-1.5">
                            <Clock size={11} /> {new Date(iv.scheduled_at ?? iv.created_at).toLocaleDateString()}
                          </div>
                        </div>
                        <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          iv.status === 'completed' ? 'text-emerald-700 bg-emerald-50 border border-emerald-100' :
                          iv.status === 'scheduled' ? 'text-indigo-700 bg-indigo-50 border border-indigo-100' : 'text-slate-500 bg-slate-100'
                        }`}>{iv.status}</span>
                      </div>
                      {iv.notes && <p className="text-xs text-slate-600 leading-relaxed bg-white p-2.5 rounded border border-slate-200">{iv.notes}</p>}
                      <div className="flex items-center gap-2 text-[9px] font-bold text-slate-400 uppercase tracking-wider pt-1">
                        <UserCheck size={11} className="text-indigo-600" />
                        <span>Logged By: {iv.advisor || 'Staff Advisor'}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Intervention Modal */}
      {showInterventionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)' }}>
          <div className="bg-white p-6 md:p-8 w-full max-w-md animate-fade-in border border-slate-200 rounded-2xl shadow-xl">
            <h3 className="text-base font-bold text-slate-800 mb-1">Log Advisor Intervention</h3>
            <p className="text-xs text-slate-400 font-semibold mb-5">Create a wellness and academic support record.</p>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">Intervention Type</label>
                <select
                  value={interventionType}
                  onChange={e => setInterventionType(e.target.value)}
                  className="form-input w-full cursor-pointer bg-white border-slate-200"
                  style={{ height: '40px' }}
                >
                  <option value="email_outreach">Email Outreach</option>
                  <option value="one_on_one">One-on-One Meeting</option>
                  <option value="academic_support">Academic Support</option>
                  <option value="counseling">Counseling Referral</option>
                  <option value="peer_mentoring">Peer Mentoring</option>
                  <option value="financial_aid">Financial Aid Help</option>
                  <option value="early_alert">Early Warning Alert</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">Action Notes</label>
                <textarea
                  value={interventionNote}
                  onChange={e => setInterventionNote(e.target.value)}
                  rows={4}
                  className="form-input w-full resize-none leading-relaxed border-slate-200"
                  placeholder="Record summary notes of the student conversation..."
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowInterventionModal(false)} className="btn-secondary flex-1 cursor-pointer">Cancel</button>
              <button onClick={handleIntervention} disabled={submitting} className="btn-primary flex-1 cursor-pointer">
                {submitting ? 'Saving Log...' : 'Log Intervention'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentProfilePage;
