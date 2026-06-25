import React, { useEffect, useState } from 'react';
import { FileText, Download, Printer, User, Loader2, CheckCircle, BarChart3, TrendingUp, ShieldAlert, Award } from 'lucide-react';
import api, { apiService } from '../services/api';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';

const REPORT_TABS = [
  { key: 'at-risk', label: 'At-Risk Students', icon: ShieldAlert, desc: 'Identifies cohorts exceeding critical predictive thresholds' },
  { key: 'course-performance', label: 'Course Performance', icon: Award, desc: 'Reviews retention, averages, and engagement by module' },
  { key: 'intervention-effectiveness', label: 'Interventions', icon: TrendingUp, desc: 'Evaluates recovery and risk scores changes' },
  { key: 'student-progress', label: 'Student Progress', icon: BarChart3, desc: 'Tracks active VLE click timelines and logins' },
];

const ReportsPage: React.FC = () => {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState('at-risk');
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  
  // Data
  const [reportData, setReportData] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<number | ''>('');

  const isStudent = user?.role === 'student';

  const fetchStudents = async () => {
    try {
      const res = await apiService.getStudents({ page_size: 150 });
      const items = res.items || [];
      setStudents(items);
      if (items.length > 0) {
        setSelectedStudentId(items[0].id);
      }
    } catch {}
  };

  useEffect(() => {
    if (!isStudent && activeTab === 'student-progress') {
      fetchStudents();
    }
  }, [activeTab]);

  const loadReportData = async () => {
    setLoading(true);
    setReportData([]);
    try {
      let data = [];
      if (activeTab === 'at-risk') {
        data = await apiService.getAtRiskReportData();
      } else if (activeTab === 'course-performance') {
        data = await apiService.getCoursePerfReportData();
      } else if (activeTab === 'intervention-effectiveness') {
        data = await apiService.getInterventionEffReportData();
      } else if (activeTab === 'student-progress') {
        // If logged in user is a student, the endpoint auto-resolves their student_profile_id.
        // Otherwise, send the selectedStudentId query param.
        const sId = isStudent ? undefined : (selectedStudentId || undefined);
        data = await apiService.getStudentProgressReportData(sId);
      }
      setReportData(data);
    } catch {
      toast.error('Failed to generate report preview data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Avoid double load when switching to student-progress before students are loaded
    if (activeTab === 'student-progress' && !isStudent && selectedStudentId === '') {
      return;
    }
    loadReportData();
  }, [activeTab, selectedStudentId]);

  const handleDownload = async (format: 'csv' | 'excel' | 'pdf') => {
    setDownloading(format);
    try {
      let endpoint = `/reports/${activeTab}/${format}`;
      if (activeTab === 'student-progress' && !isStudent && selectedStudentId) {
        endpoint += `?student_id=${selectedStudentId}`;
      }
      
      const response = await api.get(endpoint, { responseType: 'blob' });
      const ext = format === 'excel' ? 'xlsx' : format === 'pdf' ? 'pdf' : 'csv';
      const contentType = format === 'excel' 
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : format === 'pdf'
          ? 'application/pdf'
          : 'text/csv';

      const blob = new Blob([response.data], { type: contentType });
      const blobUrl = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${activeTab}_report_${new Date().toISOString().slice(0, 10)}.${ext}`;
      a.click();
      URL.revokeObjectURL(blobUrl);
      toast.success(`Downloaded ${format.toUpperCase()} report`);
    } catch {
      toast.error(`Failed to export ${format.toUpperCase()} file`);
    } finally {
      setDownloading(null);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Columns selector
  const getHeaders = () => {
    if (reportData.length === 0) return [];
    return Object.keys(reportData[0]);
  };

  return (
    <div className="space-y-6 max-w-5xl print:p-0">
      {/* Title (hidden during print) */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-200 pb-4.5 gap-4 print:hidden">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">Report Exporter</h2>
          <p className="text-xs text-slate-500 font-semibold mt-0.5 font-sans">Export academic cohort registers, pass outcomes, and risk categories</p>
        </div>
        
        <div className="flex items-center gap-3">
          <button
            onClick={() => handleDownload('csv')}
            disabled={loading || downloading !== null || reportData.length === 0}
            className="btn-ghost flex items-center gap-2 text-xs border border-slate-200 bg-white"
          >
            {downloading === 'csv' ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
            <span>Export CSV</span>
          </button>
          
          <button
            onClick={() => handleDownload('excel')}
            disabled={loading || downloading !== null || reportData.length === 0}
            className="btn-ghost flex items-center gap-2 text-xs border border-slate-200 bg-white"
          >
            {downloading === 'excel' ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
            <span>Export Excel</span>
          </button>

          <button
            onClick={() => handleDownload('pdf')}
            disabled={loading || downloading !== null || reportData.length === 0}
            className="btn-primary flex items-center gap-2 text-xs cursor-pointer animate-pulse-ring"
          >
            {downloading === 'pdf' ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Tabs list (hidden during print) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 print:hidden">
        {REPORT_TABS.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                isActive
                  ? 'border-indigo-500 bg-indigo-50/40 shadow-xs'
                  : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <Icon size={16} className={isActive ? 'text-indigo-600' : 'text-slate-400'} />
                <span className="text-xs font-bold text-slate-700">{tab.label}</span>
              </div>
              <p className="text-[10px] text-slate-400 font-semibold mt-2.5 leading-normal">{tab.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Controls: Student dropdown for student-progress (hidden during print) */}
      {activeTab === 'student-progress' && !isStudent && (
        <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3 print:hidden">
          <User size={15} className="text-indigo-500" />
          <span className="text-xs font-bold text-slate-700">Select Cohort Student:</span>
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(Number(e.target.value))}
            className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white font-semibold text-slate-700 max-w-xs"
          >
            {students.map(s => (
              <option key={s.id} value={s.id}>{s.student_id} — {s.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* Print View Header (only visible when printing) */}
      <div className="hidden print:block border-b-2 border-slate-800 pb-4 mb-6">
        <h1 className="text-2xl font-extrabold text-slate-900 uppercase tracking-tight">EduRetain Academic Intelligence</h1>
        <p className="text-sm font-bold text-slate-500 uppercase tracking-widest mt-1">Official Institutional Registry Report</p>
        <div className="grid grid-cols-2 mt-4 text-xs font-semibold text-slate-600 gap-2">
          <div>Report Type: {REPORT_TABS.find(t => t.key === activeTab)?.label}</div>
          <div className="text-right">Generated Date: {new Date().toLocaleDateString()}</div>
        </div>
      </div>

      {/* Preview Content */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs print:border-none print:shadow-none">
        <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex justify-between items-center print:hidden">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Report Preview</span>
          {reportData.length > 0 && (
            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 uppercase flex items-center gap-1">
              <CheckCircle size={10} /> Live Data Synced
            </span>
          )}
        </div>

        {loading ? (
          <div className="p-16 flex flex-col items-center justify-center text-slate-400 gap-2.5">
            <Loader2 className="animate-spin text-indigo-500" size={24} />
            <span className="text-xs font-semibold">Compiling records and calculating metrics...</span>
          </div>
        ) : reportData.length === 0 ? (
          <div className="p-16 text-center text-slate-400">
            <FileText size={36} className="mx-auto mb-3 opacity-60 text-indigo-500" />
            <p className="text-sm font-bold text-slate-600">No report records found</p>
            <p className="text-xs text-slate-400 mt-1">Ready to export. Verify active database dataset files are ingested.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left print:text-[10px]">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 text-[10px] font-bold uppercase tracking-wider print:bg-transparent">
                  {getHeaders().map(h => (
                    <th key={h} className="px-6 py-4.5">{h.replace(/_/g, ' ')}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {reportData.map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50/30 transition-colors">
                    {Object.values(row).map((val: any, j) => {
                      const strVal = String(val ?? '—');
                      const isRisk = strVal === 'Critical' || strVal === 'High' || strVal === 'Medium' || strVal === 'Low';
                      return (
                        <td key={j} className="px-6 py-4 font-semibold text-slate-600 print:py-2">
                          {isRisk ? (
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md border ${
                              strVal === 'Critical' ? 'text-red-700 bg-red-50 border-red-100' :
                              strVal === 'High' ? 'text-orange-700 bg-orange-50 border-orange-100' :
                              strVal === 'Medium' ? 'text-amber-700 bg-amber-50 border-amber-100' :
                              'text-emerald-700 bg-emerald-50 border-emerald-100'
                            }`}>
                              {strVal}
                            </span>
                          ) : (
                            strVal
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      
      {/* Print View Footer */}
      <div className="hidden print:block text-center text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-12 border-t border-slate-200 pt-4">
        Confidential Academic Document · For Internal Use Only · Powered by EduRetain
      </div>

    </div>
  );
};

export default ReportsPage;
