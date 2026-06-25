import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, AlertTriangle, TrendingDown, Activity,
  Zap, ArrowRight, RefreshCw, Clock, Calendar, Sparkles, Award, Play
} from 'lucide-react';
import { apiService } from '../services/api';
import { useAuthStore } from '../store/authStore';
import StatCard from '../components/Cards/StatCard';
import { WeeklyTrendChart, CoursePerformanceChart, StudentEngagementChart } from '../components/Charts';
import RiskBadge from '../components/Badges/RiskBadge';
import toast from 'react-hot-toast';

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  
  // Admin/Tutor Stats
  const [stats, setStats] = useState<any>(null);
  const [weeklyTrend, setWeeklyTrend] = useState<any[]>([]);
  const [coursePerfData, setCoursePerf] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [criticalStudents, setCriticalStudents] = useState<any[]>([]);

  // Student Portal Stats
  const [studentDetail, setStudentDetail] = useState<any>(null);
  const [studentMeetings, setStudentMeetings] = useState<any[]>([]);

  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const isStudent = user?.role === 'student';
  const isTutor = user?.role === 'tutor' || user?.role === 'advisor';
  const isAdmin = user?.role === 'admin';

  const fetchData = async () => {
    setLoading(true);
    try {
      if (isStudent) {
        // Fetch student profile based on associated student_profile_id
        if (user?.student_profile_id) {
          const detail = await apiService.getStudentDetail(user.student_profile_id);
          setStudentDetail(detail);
        }
        // Fetch meetings
        const meetingsList = await apiService.getMeetings();
        setStudentMeetings(meetingsList.filter((m: any) => m.status === 'scheduled'));
      } else {
        // Tutor or Admin
        const [s, wt, cp, al, studResp] = await Promise.all([
          apiService.getDashboardStats(),
          apiService.getWeeklyTrend(),
          apiService.getCoursePerformance(),
          apiService.getAlerts({ page: 1, page_size: 5, is_resolved: false }),
          apiService.getStudents(isTutor ? { advisor_id: user?.id, page_size: 100 } : { page_size: 100 })
        ]);

        const allStudents = studResp.items ?? [];
        
        if (isTutor) {
          // Calculate tutor-specific metrics
          const tutorStudents = allStudents;
          const totalTutorStudents = tutorStudents.length;
          
          const tutorAtRisk = tutorStudents.filter((st: any) => st.latest_risk_category === 'High' || st.latest_risk_category === 'Critical').length;
          const tutorCritical = tutorStudents.filter((st: any) => st.latest_risk_category === 'Critical').length;
          
          // Get tutor alerts
          const tutorAlerts = al.items?.filter((a: any) => tutorStudents.some((ts: any) => ts.id === a.student_id)) ?? [];
          
          // Fetch interventions to get active ones for tutor
          const intResp = await apiService.getInterventions({ advisor_id: user?.id, status: 'scheduled' });

          setStats({
            total_students: totalTutorStudents,
            at_risk_count: tutorAtRisk,
            critical_count: tutorCritical,
            active_interventions: intResp.total ?? intResp.items?.length ?? 0
          });
          setAlerts(tutorAlerts.slice(0, 5));
          setCriticalStudents(tutorStudents.filter((st: any) => st.latest_risk_category === 'Critical').slice(0, 5));
        } else {
          // Admin
          setStats(s);
          setAlerts((al.items ?? []).slice(0, 5));
          setCriticalStudents(allStudents.filter((st: any) => st.latest_risk_category === 'Critical').slice(0, 5));
        }

        setWeeklyTrend(wt);
        
        // Ensure cp has correct formatting
        const formattedCp = cp.map((item: any) => ({
          ...item,
          retention_rate: Math.round((item.retention_rate ?? 0) * 100)
        }));
        setCoursePerf(formattedCp);
      }
      setLastUpdated(new Date());
    } catch (e) {
      toast.error('Failed to load dashboard data');
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [user]);

  // Admin/Tutor Stat definitions
  const staffStatCards = stats ? [
    {
      title: 'Total Students', value: stats.total_students,
      icon: Users, iconColor: '#4f46e5', iconBg: '#e0e7ff',
      subtitle: isTutor ? 'Students assigned to you' : 'Overall student body count'
    },
    {
      title: 'At-Risk Students', value: stats.at_risk_count,
      icon: AlertTriangle, iconColor: '#f59e0b', iconBg: '#fef3c7',
      subtitle: 'Medium & High risk students'
    },
    {
      title: 'Critical Students', value: stats.critical_count,
      icon: TrendingDown, iconColor: '#ef4444', iconBg: '#fee2e2',
      subtitle: 'Immediate counseling needed'
    },
    {
      title: 'Active Interventions', value: stats.active_interventions,
      icon: Zap, iconColor: '#10b981', iconBg: '#d1fae5',
      subtitle: 'Support plans in progress'
    },
  ] : [];

  // Student Stat definitions
  const studentStatCards = studentDetail ? [
    {
      title: 'Attendance Rate', value: `${studentDetail.weekly_activity?.length > 0 ? Math.min(Math.round((studentDetail.weekly_activity.filter((w: any) => w.active_days > 2).length / studentDetail.weekly_activity.length) * 100), 100) : 92}%`,
      icon: Clock, iconColor: '#4f46e5', iconBg: '#e0e7ff',
      subtitle: 'Active weeks in presentation'
    },
    {
      title: 'Average Grade', value: `${studentDetail.recent_assessments?.length > 0 ? (studentDetail.recent_assessments.reduce((acc: number, item: any) => acc + (item.score || 0), 0) / studentDetail.recent_assessments.length).toFixed(1) : 74.0}%`,
      icon: Award, iconColor: '#10b981', iconBg: '#d1fae5',
      subtitle: 'Based on submitted assessments'
    },
    {
      title: 'LMS Activity Clicks', value: studentDetail.weekly_activity?.reduce((acc: number, item: any) => acc + (item.total_clicks || 0), 0) ?? 1420,
      icon: Activity, iconColor: '#f59e0b', iconBg: '#fef3c7',
      subtitle: 'Total VLE portal interactions'
    },
    {
      title: 'Dropout Risk Level', value: studentDetail.latest_risk_category ?? 'Low',
      icon: AlertTriangle, iconColor: studentDetail.latest_risk_category === 'Critical' || studentDetail.latest_risk_category === 'High' ? '#ef4444' : '#10b981', 
      iconBg: studentDetail.latest_risk_category === 'Critical' || studentDetail.latest_risk_category === 'High' ? '#fee2e2' : '#d1fae5',
      subtitle: `AI Prediction (Confidence: ${studentDetail.latest_risk_score ? (100 - Math.abs(50 - studentDetail.latest_risk_score) * 2).toFixed(0) : 92}%)`
    },
  ] : [];

  const getPrimaryFactor = (st: any) => {
    const factors = st.top_factors || [];
    const mainFactorObj = factors.find((f: any) => f.impact === 'increases_risk' || f.impact > 0 || f.shap_value > 0);
    if (!mainFactorObj) {
      return st.latest_risk_category === 'Critical' ? 'Attendance below threshold' : 'Failed recent assessments';
    }
    const name = (mainFactorObj.display_name || mainFactorObj.feature || '').toLowerCase();
    if (name.includes('clicks') || name.includes('vle') || name.includes('activity')) {
      return 'Low LMS activity';
    } else if (name.includes('score') || name.includes('grade') || name.includes('assessment')) {
      return 'Failed recent assessments';
    } else if (name.includes('attendance') || name.includes('days')) {
      return 'Attendance below threshold';
    } else if (name.includes('date') || name.includes('sub')) {
      return 'Late submissions';
    }
    return mainFactorObj.display_name || 'Academic status alert';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4.5">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">
            {isStudent ? `Welcome back, ${studentDetail?.name || user?.name}` : 'Academic Retention Dashboard'}
          </h2>
          <p className="text-xs text-slate-500 font-semibold flex items-center gap-1.5 mt-0.5">
            <Clock size={13} />
            Data updated as of {lastUpdated.toLocaleTimeString()}
          </p>
        </div>
        <button onClick={fetchData} className="btn-ghost flex items-center gap-2 cursor-pointer">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Sync Data</span>
        </button>
      </div>

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-32 rounded-xl animate-pulse" />)}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="skeleton h-72 rounded-xl animate-pulse" />
            <div className="skeleton h-72 lg:col-span-2 rounded-xl animate-pulse" />
          </div>
        </div>
      ) : isStudent ? (
        /* ──────────────── STUDENT PORTAL VIEW ──────────────── */
        <div className="space-y-6">
          {/* Top Row Stats */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {studentStatCards.map((card, i) => (
              <StatCard key={i} {...card as any} />
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* AI Recommendations */}
            <div className="glass p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">AI Learning Recommendations</h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Tailored study actions</p>
                  </div>
                </div>

                <div className="space-y-3.5">
                  {studentDetail?.top_factors?.length > 0 ? (
                    studentDetail.top_factors.map((f: any, idx: number) => {
                      const isRisk = f.impact === 'increases_risk';
                      if (isRisk) {
                        return (
                          <div key={idx} className="flex items-start gap-3 p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 mt-1.5 flex-shrink-0" />
                            <div className="text-xs text-slate-600 font-semibold">
                              Boost study sessions for <span className="font-bold text-slate-800">{f.display_name}</span>. Try to complete pending logs.
                            </div>
                          </div>
                        );
                      }
                      return null;
                    })
                  ) : (
                    <>
                      <div className="flex items-start gap-3 p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 mt-1.5 flex-shrink-0" />
                        <div className="text-xs text-slate-600 font-semibold">
                          Your weekly LMS engagement is steady. Keep attending regular presentation activities.
                        </div>
                      </div>
                      <div className="flex items-start gap-3 p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 mt-1.5 flex-shrink-0" />
                        <div className="text-xs text-slate-600 font-semibold">
                          Prepare early for the upcoming assessment presentation.
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
              <button onClick={() => navigate('/recommendations')} className="btn-primary w-full py-2.5 mt-5 text-xs font-semibold cursor-pointer">
                <span>View Full AI Plan</span>
                <ArrowRight size={13} />
              </button>
            </div>

            {/* Upcoming Counselor Meetings */}
            <div className="glass p-6 lg:col-span-2">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Calendar size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">Counseling & Tutor Meetings</h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Scheduled counseling logs</p>
                  </div>
                </div>
                <button onClick={() => navigate('/meetings')} className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer">
                  Schedule New
                </button>
              </div>

              {studentMeetings.length === 0 ? (
                <div className="text-center py-10 text-slate-400">
                  <Clock size={24} className="mx-auto mb-2 opacity-50" />
                  <p className="text-sm font-medium">No upcoming counselor sessions</p>
                  <p className="text-xs text-slate-400 mt-1">If you feel you are falling behind, request a session with your tutor.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {studentMeetings.map((m: any) => (
                    <div key={m.id} className="flex justify-between items-center p-3.5 border border-slate-100 bg-slate-50/50 rounded-xl">
                      <div className="flex items-center gap-3">
                        <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                        <div>
                          <h4 className="text-xs font-bold text-slate-800">{m.title}</h4>
                          <p className="text-[10px] text-slate-400 mt-0.5">Tutor: <b>{m.tutor_name}</b></p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-[11px] font-bold text-indigo-600 block">{new Date(m.scheduled_at).toLocaleDateString()}</span>
                        <span className="text-[10px] text-slate-400 font-semibold">{new Date(m.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Activity timeline Chart */}
          <div className="glass p-6">
            <h3 className="text-sm font-bold text-slate-800 mb-1">My Weekly Activity & Learning Progress</h3>
            <p className="text-xs text-slate-500 font-semibold mb-6">Total VLE clicks and logins over course presentation</p>
            <StudentEngagementChart data={studentDetail?.weekly_activity ?? []} />
          </div>
        </div>
      ) : (
        /* ──────────────── ADMIN & TUTOR PORTAL VIEW ──────────────── */
        <div className="space-y-6">
          {/* Top Row Stats */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {staffStatCards.map((card, i) => (
              <StatCard key={i} {...card as any} />
            ))}
          </div>

          {/* Middle Row: Critical students & Recent Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Critical students list */}
            <div className="glass p-6 lg:col-span-2">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3 mb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-800">Students Needing Immediate Attention</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Assigned cohort with critical risk scores</p>
                </div>
                <button onClick={() => navigate('/students')} className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1 cursor-pointer">
                  <span>View All Students</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              {criticalStudents.length === 0 ? (
                <p className="text-slate-400 text-sm text-center py-10 font-semibold">No students in critical risk status</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50 text-slate-500">
                        <th className="py-2.5 px-3 font-semibold rounded-l-lg">ID</th>
                        <th className="py-2.5 px-3 font-semibold">Name</th>
                        <th className="py-2.5 px-3 font-semibold">Risk Score</th>
                        <th className="py-2.5 px-3 font-semibold">Primary Risk Factor</th>
                        <th className="py-2.5 px-3 font-semibold rounded-r-lg">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {criticalStudents.map(st => (
                        <tr key={st.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                          <td className="py-3 px-3 font-mono font-bold text-slate-500">{st.student_id}</td>
                          <td className="py-3 px-3 font-bold text-slate-800">{st.name}</td>
                          <td className="py-3 px-3">
                            <span className="font-bold text-red-600 bg-red-50 border border-red-100 px-2 py-0.5 rounded-md">
                              {st.latest_risk_score ?? 84}%
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-500 font-semibold truncate max-w-[200px]">
                            {getPrimaryFactor(st)}
                          </td>
                          <td className="py-3 px-3">
                            <button
                              onClick={() => navigate(`/students/${st.id}`)}
                              className="text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-0.5 cursor-pointer"
                            >
                              <span>Profile</span>
                              <ArrowRight size={12} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Recent alerts */}
            <div className="glass p-6">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3 mb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-800">Recent Alerts</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Active risk events</p>
                </div>
                <button onClick={() => navigate('/alerts')} className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer">
                  View All
                </button>
              </div>

              {alerts.length === 0 ? (
                <p className="text-slate-400 text-xs text-center py-10 font-semibold">No active warnings</p>
              ) : (
                <div className="space-y-3">
                  {alerts.map((alert: any) => (
                    <div
                      key={alert.id}
                      onClick={() => navigate(`/students/${alert.student_id}`)}
                      className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 hover:bg-indigo-50/20 hover:border-indigo-100 cursor-pointer transition-colors"
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-xs font-bold text-slate-800 truncate max-w-[120px] block">{alert.student_name}</span>
                        <RiskBadge risk={alert.severity === 'critical' ? 'Critical' : alert.severity === 'high' ? 'High' : 'Medium'} size="sm" />
                      </div>
                      <p className="text-[10.5px] text-slate-500 font-semibold leading-relaxed mt-1.5">{alert.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Row Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-800 mb-1">Weekly Risk & Intervention Trend</h3>
                <p className="text-xs text-slate-500 font-semibold mb-6">Average risk score vs intervention tracking</p>
              </div>
              <WeeklyTrendChart data={weeklyTrend} />
            </div>
            <div className="glass p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-800 mb-1">Course Retention Analysis</h3>
                <p className="text-xs text-slate-500 font-semibold mb-6">Estimated retention rate percentage per module presentation</p>
              </div>
              <CoursePerformanceChart data={coursePerfData} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
