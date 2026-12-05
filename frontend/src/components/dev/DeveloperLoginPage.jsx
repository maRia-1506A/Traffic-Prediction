import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, Mail, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

export default function DeveloperLoginPage() {
  const {
    isAuthorizedDeveloper,
    loading,
    authError,
    firebaseConfigured,
    loginDeveloper,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const targetPath = location.state?.from?.pathname || '/internal-portal/insights';

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-3 text-slate-200 px-4">
        <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-300">Checking authentication session...</p>
      </div>
    );
  }

  if (isAuthorizedDeveloper) {
    return <Navigate to={targetPath === '/internal-portal' ? '/internal-portal/insights' : targetPath} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your authorized developer email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await loginDeveloper(email, password);
      navigate(
        targetPath && targetPath !== '/internal-portal' ? targetPath : '/internal-portal/insights',
        { replace: true }
      );
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setErrorMsg('Invalid email or password. Access is restricted to authorized developers.');
      } else if (code === 'auth/too-many-requests') {
        setErrorMsg('Too many failed sign-in attempts. Please wait a few minutes and try again.');
      } else {
        setErrorMsg(err?.message || 'Authentication failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4 py-10 font-sans">
      <div className="w-full max-w-md space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center shadow-lg">
            <ShieldCheck className="w-7 h-7 text-indigo-400" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            TrafficPulse Internal Portal
          </h1>
          <p className="text-xs text-slate-400">
            Private Developer Console · Restricted Access
          </p>
        </div>

        {/* Login Card (Strictly NO public registration) */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5">
          {!firebaseConfigured && (
            <div className="p-3.5 rounded-xl bg-amber-950/60 border border-amber-700/60 text-xs text-amber-200 space-y-1">
              <p className="font-semibold">Firebase Web App Config Required</p>
              <p className="text-amber-300/90 leading-relaxed">
                Set <code className="font-mono">VITE_FIREBASE_API_KEY</code> and related{' '}
                <code className="font-mono">VITE_FIREBASE_*</code> variables in{' '}
                <code className="font-mono">frontend/.env.local</code> or{' '}
                <code className="font-mono">frontend/.env.production</code> to enable sign-in.
              </p>
            </div>
          )}

          {(errorMsg || authError) && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-700/60 text-xs text-rose-200 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg || authError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="dev-email" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Developer Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="dev-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="developer@trafficpulse.org"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="dev-password" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="dev-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !firebaseConfigured}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-sm transition flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Authenticating...
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  Sign In to Developer Portal
                </>
              )}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-800 text-center">
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Public registration is disabled. Only manually authorized developer accounts provisioned
              in Firebase Authentication may access internal analytics, RL controls, and logs.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

