import React, { useState } from 'react';
import { Settings, Save, Shield, Bell, Database, HelpCircle, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

const SettingsPage: React.FC = () => {
  const [submitting, setSubmitting] = useState(false);
  
  // Settings states
  const [highRiskThreshold, setHighRiskThreshold] = useState(0.70);
  const [mediumRiskThreshold, setMediumRiskThreshold] = useState(0.35);
  const [minAttendance, setMinAttendance] = useState(80);
  const [lowVleClicks, setLowVleClicks] = useState(40);
  const [enableCriticalAlerts, setEnableCriticalAlerts] = useState(true);
  const [enableEmailDigest, setEnableEmailDigest] = useState(false);
  const [retrainSchedule, setRetrainSchedule] = useState('monthly');
  const [modelType, setModelType] = useState('xgboost_rf_ensemble');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    
    // Simulate API call
    setTimeout(() => {
      setSubmitting(false);
      toast.success('System settings saved successfully');
    }, 800);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Title */}
      <div className="border-b border-slate-200 pb-4.5">
        <h2 className="text-xl font-bold text-slate-800 tracking-tight">System Settings</h2>
        <p className="text-xs text-slate-500 font-semibold mt-0.5">Configure institutional risk parameters, alert levels, and AutoML model preferences</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Risk Thresholds */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Shield size={16} className="text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Predictive Risk Benchmarks</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                <span>Critical Risk Threshold (Probability)</span>
                <span className="text-slate-400 cursor-help" title="Students with a risk score above this value are marked as critical risk.">
                  <HelpCircle size={12} />
                </span>
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min="0.50"
                  max="0.95"
                  step="0.05"
                  value={highRiskThreshold}
                  onChange={(e) => setHighRiskThreshold(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
                <span className="text-sm font-bold text-slate-700 w-12 text-right">{(highRiskThreshold * 100).toFixed(0)}%</span>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                <span>Moderate Risk Threshold (Probability)</span>
                <span className="text-slate-400 cursor-help" title="Students with a risk score above this value are marked as moderate risk.">
                  <HelpCircle size={12} />
                </span>
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min="0.10"
                  max="0.49"
                  step="0.05"
                  value={mediumRiskThreshold}
                  onChange={(e) => setMediumRiskThreshold(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
                <span className="text-sm font-bold text-slate-700 w-12 text-right">{(mediumRiskThreshold * 100).toFixed(0)}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* LMS / VLE Indicators */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Database size={16} className="text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">VLE & Engagement Triggers</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Minimum Attendance Limit
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min="50"
                  max="95"
                  value={minAttendance}
                  onChange={(e) => setMinAttendance(parseInt(e.target.value) || 0)}
                  className="w-24 px-3 py-1.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                />
                <span className="text-xs font-semibold text-slate-400">% of scheduled sessions</span>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Low Weekly LMS Clicks Alert
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min="5"
                  max="200"
                  value={lowVleClicks}
                  onChange={(e) => setLowVleClicks(parseInt(e.target.value) || 0)}
                  className="w-24 px-3 py-1.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                />
                <span className="text-xs font-semibold text-slate-400">clicks per week</span>
              </div>
            </div>
          </div>
        </div>

        {/* Notifications & System Preferences */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Bell size={16} className="text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Alerts & System Schedules</h3>
          </div>

          <div className="space-y-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={enableCriticalAlerts}
                onChange={(e) => setEnableCriticalAlerts(e.target.checked)}
                className="w-4 h-4 rounded-md border-slate-300 text-indigo-600 focus:ring-indigo-500 mt-0.5 accent-indigo-600"
              />
              <div>
                <span className="text-xs font-bold text-slate-700 block">Critical Risk Alerts</span>
                <span className="text-[10px] text-slate-400 block font-semibold leading-relaxed mt-0.5">
                  Send system notification logs to assigned advisors immediately when a student is predicted as critical risk.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer border-t border-slate-100 pt-4">
              <input
                type="checkbox"
                checked={enableEmailDigest}
                onChange={(e) => setEnableEmailDigest(e.target.checked)}
                className="w-4 h-4 rounded-md border-slate-300 text-indigo-600 focus:ring-indigo-500 mt-0.5 accent-indigo-600"
              />
              <div>
                <span className="text-xs font-bold text-slate-700 block">Weekly Email Digest</span>
                <span className="text-[10px] text-slate-400 block font-semibold leading-relaxed mt-0.5">
                  Generate a summary PDF report of cohort risk levels every Friday afternoon.
                </span>
              </div>
            </label>

            <div className="border-t border-slate-100 pt-4 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Auto-Retraining Frequency</label>
                <select
                  value={retrainSchedule}
                  onChange={(e) => setRetrainSchedule(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white font-semibold text-slate-700"
                >
                  <option value="manual">Manual trigger only</option>
                  <option value="weekly">Every Sunday at 02:00 AM</option>
                  <option value="monthly">First day of every month</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">ML Classifier Model</label>
                <select
                  value={modelType}
                  onChange={(e) => setModelType(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white font-semibold text-slate-700"
                >
                  <option value="xgboost_rf_ensemble">Gradient Boosting + RF Ensemble (Recommended)</option>
                  <option value="xgboost_only">XGBoost Classifier</option>
                  <option value="random_forest">Random Forest Classifier</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary flex items-center gap-2 cursor-pointer py-2.5 px-6"
          >
            {submitting ? (
              <><Loader2 size={15} className="animate-spin" /> <span>Saving Preferences...</span></>
            ) : (
              <><Save size={15} /> <span>Save Settings</span></>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default SettingsPage;
