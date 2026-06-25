import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, Lock, Mail, Eye, EyeOff, Loader2, AlertCircle, Sparkles, ShieldCheck, Cpu } from 'lucide-react';
import { apiService } from '../services/api';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();
  const [email, setEmail] = useState('admin@university.edu');
  const [password, setPassword] = useState('admin123');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await apiService.login(email, password);
      setAuth(response.user, response.access_token);
      toast.success(`Welcome back, ${response.user.name}!`);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const demoAccounts = [
    { label: 'Admin Access', email: 'admin@university.edu', password: 'admin123', desc: 'Manage system settings & dataset' },
    { label: 'Tutor Access', email: 'tutor@university.edu', password: 'tutor123', desc: 'Track students, interventions, schedule meetings' },
    { label: 'Student Access', email: '1000000@university.edu', password: 'student123', desc: 'View attendance, assessments, AI suggestions' },
  ];

  const features = [
    { icon: Sparkles, title: 'AI Prediction Explanations', desc: 'Explains risk predictions using plain-English factors' },
    { icon: ShieldCheck, title: 'Early Intervention Logs', desc: 'Automates student wellness support scheduling' },
    { icon: Cpu, title: 'Unified Data Operations', desc: 'Clean, simplified OULAD model training pipeline' },
  ];

  return (
    <div className="min-h-screen flex relative overflow-hidden bg-slate-50">
      {/* Background orbs */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] rounded-full opacity-30 blur-[120px] pointer-events-none"
        style={{ background: 'radial-gradient(circle, #e0e7ff, transparent)' }} />
      <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] rounded-full opacity-30 blur-[120px] pointer-events-none"
        style={{ background: 'radial-gradient(circle, #d1fae5, transparent)' }} />

      {/* Split layout: Left column (SaaS Intro) */}
      <div className="hidden lg:flex lg:w-1/2 p-16 flex-col justify-between relative overflow-hidden border-r border-slate-200 bg-white">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-indigo-500/5 via-transparent to-transparent pointer-events-none" />

        {/* Brand Header */}
        <div className="flex items-center gap-3 relative z-10">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #4f46e5, #6366f1)' }}>
            <GraduationCap size={20} className="text-white" />
          </div>
          <div>
            <span className="text-lg font-extrabold text-slate-800 tracking-tight leading-none">EduRetain</span>
            <span className="text-[9px] text-indigo-600 font-extrabold tracking-wider uppercase block mt-0.5">SaaS Analytics Platform</span>
          </div>
        </div>

        {/* Hero content */}
        <div className="my-auto max-w-lg relative z-10 space-y-8">
          <div>
            <h1 className="text-4xl font-extrabold text-slate-800 tracking-tight leading-tight mb-4">
              Empower student success with <span className="text-indigo-600 font-extrabold">predictive intelligence</span>.
            </h1>
            <p className="text-sm text-slate-500 font-medium leading-relaxed">
              An enterprise-grade educational analytics platform that predicts dropout risk, coordinates academic interventions, and improves graduation rates.
            </p>
          </div>

          {/* Features check list */}
          <div className="space-y-4">
            {features.map((f, idx) => (
              <div key={idx} className="flex gap-4 p-4 rounded-xl border border-slate-100 bg-slate-50 hover:bg-slate-100/60 transition-all duration-200">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center flex-shrink-0 text-indigo-600">
                  <f.icon size={19} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800 leading-snug">{f.title}</h4>
                  <p className="text-xs text-slate-500 mt-0.5 leading-normal font-semibold">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="text-xs text-slate-400 font-bold relative z-10">
          © 2026 EduRetain Inc. All rights reserved. Trusted by modern educational institutions.
        </div>
      </div>

      {/* Split layout: Right column (Form Card) */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 relative z-10">
        <div className="w-full max-w-md animate-fade-in space-y-6">
          <div className="text-center lg:hidden">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-4"
              style={{ background: 'linear-gradient(135deg, #4f46e5, #6366f1)' }}>
              <GraduationCap size={26} className="text-white" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-800">EduRetain</h1>
            <p className="text-indigo-600 text-xs mt-1 font-bold">Student Success Analytics Platform</p>
          </div>

          <div className="bg-white p-8 md:p-10 border border-slate-200 rounded-2xl shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-48 h-48 rounded-full bg-indigo-500/5 blur-3xl pointer-events-none" />

            <div className="mb-6">
              <h2 className="text-2xl font-extrabold text-slate-800 tracking-tight">Sign In</h2>
              <p className="text-xs text-slate-500 font-semibold mt-1">Enter your credentials to access the analytics workspace.</p>
            </div>

            {error && (
              <div className="flex items-center gap-2.5 p-3.5 mb-5 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-semibold animate-shake">
                <AlertCircle size={15} className="flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Email Address</label>
                <div className="relative">
                  <Mail size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="form-input w-full pl-11 focus:border-indigo-500"
                    placeholder="you@university.edu"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Password</label>
                <div className="relative">
                  <Lock size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="password"
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="form-input w-full pl-11 pr-11 focus:border-indigo-500"
                    placeholder="••••••••"
                    required
                  />
                  <button type="button" onClick={() => setShowPw(!showPw)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer">
                    {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={e => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                  />
                  <span className="text-xs text-slate-500 font-semibold">Remember me</span>
                </label>
                <button type="button" onClick={() => toast('Please contact the IT helpdesk to reset your password.')}
                  className="text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline focus:outline-none cursor-pointer">
                  Forgot password?
                </button>
              </div>

              <button
                id="login-btn"
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-2.5 mt-4 disabled:opacity-60 disabled:cursor-not-allowed select-none cursor-pointer"
              >
                {loading ? <><Loader2 size={15} className="animate-spin" /> Signing in...</> : 'Sign In'}
              </button>
            </form>

            {/* Quick login demo accounts */}
            <div className="mt-8 pt-6 border-t border-slate-100">
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-3">Quick Demo Access</p>
              <div className="grid grid-cols-1 gap-2">
                {demoAccounts.map(acc => (
                  <button
                    key={acc.label}
                    type="button"
                    onClick={() => { setEmail(acc.email); setPassword(acc.password); }}
                    className="flex justify-between items-center w-full px-3.5 py-2 rounded-xl border border-slate-200/80 text-slate-600
                      hover:bg-slate-50 hover:text-slate-900 transition-all duration-150 text-left bg-slate-50/50 cursor-pointer"
                  >
                    <div>
                      <span className="text-xs font-bold block">{acc.label}</span>
                      <span className="text-[9px] text-slate-400 font-semibold mt-0.5 block leading-normal">{acc.desc}</span>
                    </div>
                    <span className="text-[10px] font-mono text-indigo-600 font-bold bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md flex-shrink-0 ml-2">
                      {acc.email.split('@')[0]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
