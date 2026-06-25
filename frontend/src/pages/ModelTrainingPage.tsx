import React, { useEffect, useState } from 'react';
import { Cpu, Play, RefreshCw, CheckCircle, Clock, AlertCircle, BarChart2, Info, Layers, Compass, BarChart } from 'lucide-react';
import { apiService } from '../services/api';
import toast from 'react-hot-toast';

const ModelTrainingPage: React.FC = () => {
  const [status, setStatus] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [training, setTraining] = useState(false);
  const [pollInterval, setPollInterval] = useState<any>(null);

  const fetchStatus = async () => {
    try {
      const s = await apiService.getTrainingStatus();
      setStatus(s);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchStatus(); return () => clearInterval(pollInterval); }, []);

  const handleTrain = async () => {
    setTraining(true);
    try {
      await apiService.triggerTraining();
      toast.success('Training pipeline started!');
      // Poll every 3 seconds
      const interval = setInterval(async () => {
        const s = await apiService.getTrainingStatus();
        setStatus(s);
        if (s?.status === 'completed' || s?.status === 'failed') {
          clearInterval(interval);
          setTraining(false);
          toast[s.status === 'completed' ? 'success' : 'error'](
            s.status === 'completed' ? 'Training completed!' : 'Training failed'
          );
        }
      }, 3000);
      setPollInterval(interval);
    } catch (e: any) {
      toast.error(e?.response?.data?.detail ?? 'Failed to start training');
      setTraining(false);
    }
  };

  const metrics = status?.metrics ?? {};
  const isRunning = status?.status === 'running' || training;

  return (
    <div className="space-y-6 p-2 max-w-5xl">
      {/* Title */}
      <div className="border-b border-white/[0.03] pb-5">
        <h2 className="text-xl font-extrabold text-white tracking-tight">ML Pipeline Workspace</h2>
        <p className="text-xs text-slate-500 font-semibold mt-1">Train ensemble model algorithms, inspect classification metrics, and run feature weights updates</p>
      </div>

      {/* Header Pipeline Controller Card */}
      <div className="glass p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4 text-center md:text-left flex-col md:flex-row">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(59,130,246,0.15))' }}>
            <Cpu size={22} className="text-indigo-400" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-white uppercase tracking-wider">Model Training Controller</h2>
            <p className="text-xs text-slate-500 font-semibold mt-1 max-w-lg">
              XGBoost + Random Forest ensemble classifier. Incorporates SHAP values to explain predictive variables for each student.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button onClick={fetchStatus} className="btn-ghost" disabled={loading}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          
          <button
            onClick={handleTrain}
            disabled={isRunning}
            className="btn-primary py-2.5 px-5 disabled:opacity-60 disabled:cursor-not-allowed select-none text-xs"
          >
            {isRunning ? (
              <><RefreshCw size={14} className="animate-spin" /> <span>Running Pipeline...</span></>
            ) : (
              <><Play size={14} /> <span>Trigger Pipeline</span></>
            )}
          </button>
        </div>
      </div>

      {/* Status Panel */}
      {status && (
        <div className="glass p-6 md:p-8 space-y-6">
          <div className="flex items-center gap-2.5 border-b border-white/[0.03] pb-4">
            <div className="flex items-center gap-2 flex-grow">
              {status.status === 'completed' && <CheckCircle size={16} className="text-emerald-400" />}
              {status.status === 'running' && <RefreshCw size={16} className="text-indigo-400 animate-spin" />}
              {status.status === 'failed' && <AlertCircle size={16} className="text-red-400" />}
              {(!status.status || status.status === 'not_started') && <Info size={16} className="text-slate-400" />}
              <span className="text-sm font-extrabold text-white uppercase tracking-wider capitalize">
                Status: {status.status?.replace(/_/g, ' ') ?? 'Not Started'}
              </span>
            </div>
            
            {status.trained_at && (
              <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                <Clock size={13} className="text-slate-600" />
                <span>Last Run: {new Date(status.trained_at).toLocaleString()}</span>
              </span>
            )}
          </div>

          {/* Stepper Progress Bar */}
          {isRunning && (
            <div className="space-y-2.5 p-4.5 rounded-xl bg-white/[0.01] border border-white/[0.03]">
              <div className="progress-track h-2">
                <div className="progress-fill"
                  style={{ width: `${status.progress ?? 50}%`, background: 'linear-gradient(90deg, #6366f1, #3b82f6)' }} />
              </div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex justify-between items-center">
                <span>{status.current_step ?? 'Optimizing hyperparameters...'}</span>
                <span className="text-indigo-400">{status.progress ?? 50}%</span>
              </div>
            </div>
          )}

          {/* Metrics Metrics Grid */}
          {Object.keys(metrics).length > 0 && (
            <div className="space-y-4">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <BarChart size={12} className="text-indigo-400" />
                <span>Ensemble Evaluation Coefficients</span>
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                {[
                  { key: 'accuracy', label: 'Model Accuracy', fmt: (v: number) => `${(v*100).toFixed(1)}%`, color: '#60a5fa', bg: 'rgba(96,165,250,0.1)' },
                  { key: 'roc_auc', label: 'AUC-ROC Score', fmt: (v: number) => v.toFixed(3), color: '#8b5cf6', bg: 'rgba(139,92,246,0.1)' },
                  { key: 'precision', label: 'Precision', fmt: (v: number) => `${(v*100).toFixed(1)}%`, color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
                  { key: 'recall', label: 'Recall', fmt: (v: number) => `${(v*100).toFixed(1)}%`, color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
                  { key: 'f1_score', label: 'F1 Metric', fmt: (v: number) => v.toFixed(3), color: '#34d399', bg: 'rgba(52,211,153,0.1)' },
                  { key: 'training_samples', label: 'Train Samples', fmt: (v: number) => v.toLocaleString(), color: '#a78bfa', bg: 'rgba(167,139,250,0.1)' },
                  { key: 'test_samples', label: 'Test Samples', fmt: (v: number) => v.toLocaleString(), color: '#ec4899', bg: 'rgba(236,72,153,0.1)' },
                  { key: 'features_used', label: 'Features Used', fmt: (v: number) => String(v), color: '#06b6d4', bg: 'rgba(6,182,212,0.1)' },
                ].filter(m => metrics[m.key] !== undefined).map(m => (
                  <div key={m.key} className="p-4.5 rounded-xl bg-white/[0.01] border border-white/[0.03] text-center flex flex-col justify-between h-full hover:border-indigo-500/10 transition-colors">
                    <div className="text-xl font-extrabold" style={{ color: m.color }}>{m.fmt(metrics[m.key])}</div>
                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-2">{m.label}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Stepper Pipeline Architecture Info */}
      <div className="glass p-6 md:p-8 space-y-6">
        <div>
          <h3 className="text-sm font-extrabold text-white uppercase tracking-wider mb-1">Ensemble Pipeline Flow</h3>
          <p className="text-xs text-slate-500 font-semibold">Step-by-step description of unsupervised and supervised components</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: '1', title: 'Feature Encoders', color: '#6366f1', bg: 'rgba(99,102,241,0.1)',
              items: ['Demographic one-hot vectors', 'Weekly VLE click counts', 'Assessment submission timing', 'Missed assignment counts']
            },
            {
              step: '2', title: 'ML Classifier Stacking', color: '#8b5cf6', bg: 'rgba(139,92,246,0.1)',
              items: ['XGBoost gradient boosting', 'Random Forest tree arrays', 'Cross-entropy evaluation', 'Ensemble stacking learner']
            },
            {
              step: '3', title: 'Explainability Engine', color: '#10b981', bg: 'rgba(16,185,129,0.1)',
              items: ['SHAP coefficients calculations', 'Individual student charts', 'Centroid peer cluster groups', 'Advisor outreach suggestions']
            },
          ].map(card => (
            <div key={card.step} className="p-5 rounded-2xl bg-white/[0.01] border border-white/[0.03] space-y-4 hover:border-indigo-500/10 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white shadow"
                  style={{ background: card.color }}>
                  {card.step}
                </div>
                <span className="text-xs font-extrabold text-white uppercase tracking-wider">{card.title}</span>
              </div>
              <ul className="space-y-2">
                {card.items.map((item, i) => (
                  <li key={i} className="text-xs font-semibold text-slate-400 flex items-start gap-2 leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{ background: card.color }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ModelTrainingPage;
