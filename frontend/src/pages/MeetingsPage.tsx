import React, { useEffect, useState } from 'react';
import { Calendar, Clock, Plus, User, Check, X, FileText, Loader2 } from 'lucide-react';
import { apiService } from '../services/api';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';

const MeetingsPage: React.FC = () => {
  const { user } = useAuthStore();
  const [meetings, setMeetings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState<any>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [meetingNotes, setMeetingNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // List of students for tutors to schedule meetings
  const [students, setStudents] = useState<any[]>([]);

  const isStudent = user?.role === 'student';
  const isTutor = user?.role === 'tutor' || user?.role === 'advisor';

  const fetchMeetings = async () => {
    setLoading(true);
    try {
      const data = await apiService.getMeetings();
      setMeetings(data);
    } catch {
      toast.error('Failed to load meetings');
    } finally {
      setLoading(false);
    }
  };

  const fetchStudents = async () => {
    try {
      const res = await apiService.getStudents({ page_size: 100 });
      setStudents(res.items || []);
    } catch {}
  };

  useEffect(() => {
    fetchMeetings();
    if (isTutor) {
      fetchStudents();
    }
  }, []);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !scheduledAt) {
      toast.error('Please fill in all fields');
      return;
    }

    setSubmitting(true);
    try {
      let targetStudentId = 0;
      let targetTutorId = 0;

      if (isStudent) {
        // Student scheduling with their tutor
        if (!user?.student_profile_id) {
          toast.error('No student profile associated with this account');
          setSubmitting(false);
          return;
        }
        targetStudentId = user.student_profile_id;
        
        // Find tutor ID (get student's assigned tutor)
        const profile = await apiService.getStudentDetail(user.student_profile_id);
        if (profile?.advisor_id) {
          targetTutorId = profile.advisor_id;
        } else {
          // Fallback: find any tutor
          const usersRes = await apiService.getUsers({ role: 'tutor' });
          if (usersRes.items?.length > 0) {
            targetTutorId = usersRes.items[0].id;
          } else {
            toast.error('No tutors available to schedule with');
            setSubmitting(false);
            return;
          }
        }
      } else {
        // Tutor scheduling with student
        const selectElement = document.getElementById('studentSelect') as HTMLSelectElement;
        if (!selectElement || !selectElement.value) {
          toast.error('Please select a student');
          setSubmitting(false);
          return;
        }
        targetStudentId = Number(selectElement.value);
        targetTutorId = user!.id;
      }

      await apiService.scheduleMeeting({
        student_id: targetStudentId,
        tutor_id: targetTutorId,
        title,
        scheduled_at: new Date(scheduledAt).toISOString(),
        notes: ''
      });

      toast.success('Meeting scheduled successfully');
      setShowScheduleModal(false);
      setTitle('');
      setScheduledAt('');
      fetchMeetings();
    } catch {
      toast.error('Failed to schedule meeting');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (meetingId: number, status: 'completed' | 'cancelled', notes: string = '') => {
    try {
      await apiService.updateMeeting(meetingId, { status, notes });
      toast.success(`Meeting marked as ${status}`);
      setShowNotesModal(null);
      setMeetingNotes('');
      fetchMeetings();
    } catch {
      toast.error('Failed to update meeting status');
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Title */}
      <div className="flex justify-between items-center border-b border-slate-200 pb-4.5">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">Counseling Sessions</h2>
          <p className="text-xs text-slate-500 font-semibold mt-0.5">Manage 1-on-1 tutor advisory and wellness chats</p>
        </div>
        <button onClick={() => setShowScheduleModal(true)} className="btn-primary flex items-center gap-2 cursor-pointer">
          <Plus size={15} />
          <span>Schedule Session</span>
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-24 rounded-xl animate-pulse" />)}
        </div>
      ) : meetings.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-400">
          <Calendar size={36} className="mx-auto mb-3 opacity-60 text-indigo-500" />
          <p className="text-sm font-bold text-slate-600">No scheduled sessions found</p>
          <p className="text-xs text-slate-400 mt-1">Ready to create a new session calendar event.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {meetings.map((m) => {
            const isScheduled = m.status === 'scheduled';
            const isCompleted = m.status === 'completed';
            const isCancelled = m.status === 'cancelled';
            
            return (
              <div key={m.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between hover:border-slate-300 transition-colors">
                <div>
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md border ${
                        isCompleted ? 'text-emerald-700 bg-emerald-50 border-emerald-100' :
                        isCancelled ? 'text-slate-500 bg-slate-100 border-slate-200' :
                        'text-indigo-700 bg-indigo-50 border-indigo-100'
                      }`}>
                        {m.status}
                      </span>
                      <h3 className="text-sm font-bold text-slate-800 mt-2">{m.title}</h3>
                    </div>
                    <div className="text-right text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                      <div className="flex items-center gap-1">
                        <Clock size={11} className="text-slate-400" />
                        <span>{new Date(m.scheduled_at).toLocaleDateString()}</span>
                      </div>
                      <div className="mt-1">{new Date(m.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                    </div>
                  </div>

                  <div className="space-y-2 mt-4 pt-3 border-t border-slate-100 text-xs font-semibold text-slate-500">
                    <div className="flex items-center gap-2">
                      <User size={13} className="text-indigo-600" />
                      <span>{isStudent ? `Tutor: ${m.tutor_name}` : `Student: ${m.student_name}`}</span>
                    </div>
                    {m.notes && (
                      <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-slate-600 mt-2 font-medium">
                        <span className="font-bold block text-[10px] uppercase text-slate-400 mb-0.5">Counseling Notes</span>
                        {m.notes}
                      </div>
                    )}
                  </div>
                </div>

                {isScheduled && (
                  <div className="flex gap-2.5 mt-5 pt-3 border-t border-slate-100">
                    {isTutor && (
                      <button
                        onClick={() => setShowNotesModal(m)}
                        className="btn-primary py-2 flex-1 text-xs cursor-pointer"
                      >
                        <Check size={13} /> Complete
                      </button>
                    )}
                    <button
                      onClick={() => handleUpdateStatus(m.id, 'cancelled')}
                      className="btn-secondary py-2 flex-1 text-xs text-red-600 bg-red-50 hover:bg-red-100 border-red-100 cursor-pointer"
                    >
                      <X size={13} /> Cancel
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Schedule Modal */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)' }}>
          <form onSubmit={handleSchedule} className="bg-white p-6 md:p-8 w-full max-w-md animate-fade-in border border-slate-200 rounded-2xl shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-800">Schedule Counseling Session</h3>
            
            {isTutor && (
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Select Student</label>
                <select id="studentSelect" className="form-input w-full cursor-pointer bg-white border-slate-200" style={{ height: '40px' }} required>
                  <option value="">-- Choose a Student --</option>
                  {students.map(s => (
                    <option key={s.id} value={s.id}>{s.name} ({s.student_id})</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Session Topic</label>
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="form-input w-full border-slate-200"
                placeholder="e.g. Assessment Review, Academic Support"
                required
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Scheduled Date & Time</label>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={e => setScheduledAt(e.target.value)}
                className="form-input w-full border-slate-200"
                required
              />
            </div>

            <div className="flex gap-3 pt-3">
              <button type="button" onClick={() => setShowScheduleModal(false)} className="btn-secondary flex-1 cursor-pointer">Cancel</button>
              <button type="submit" disabled={submitting} className="btn-primary flex-1 cursor-pointer">
                {submitting ? 'Scheduling...' : 'Schedule'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Complete Meeting Modal */}
      {showNotesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)' }}>
          <div className="bg-white p-6 md:p-8 w-full max-w-md animate-fade-in border border-slate-200 rounded-2xl shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-800">Complete Meeting Log</h3>
            <p className="text-xs text-slate-400 font-semibold">Record counselling feedback notes for student <b>{showNotesModal.student_name}</b>.</p>
            
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Counselling Session Notes</label>
              <textarea
                value={meetingNotes}
                onChange={e => setMeetingNotes(e.target.value)}
                rows={4}
                className="form-input w-full resize-none leading-relaxed border-slate-200"
                placeholder="Write summary findings or study recommendations agreed upon..."
                required
              />
            </div>

            <div className="flex gap-3 pt-3">
              <button type="button" onClick={() => setShowNotesModal(null)} className="btn-secondary flex-1 cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={() => handleUpdateStatus(showNotesModal.id, 'completed', meetingNotes)}
                className="btn-primary flex-1 cursor-pointer"
              >
                Save & Complete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MeetingsPage;
