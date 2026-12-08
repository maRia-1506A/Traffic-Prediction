import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate, Link } from 'react-router-dom';
import { AlertCircle, Loader2, Lock, ArrowLeft, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

function GitHubIcon({ className = 'w-5 h-5' }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}

export default function DeveloperLoginPage() {
  const {
    isAuthorizedDeveloper,
    loading,
    authError,
    firebaseConfigured,
    loginWithGithub,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const targetPath = location.state?.from?.pathname || '/developer-portal/insights';

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex flex-col items-center justify-center gap-3 text-slate-600 px-4">
        <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-600">
          Checking GitHub authentication session...
        </p>
      </div>
    );
  }

  if (isAuthorizedDeveloper) {
    return (
      <Navigate
        to={targetPath === '/developer-portal' ? '/developer-portal/insights' : targetPath}
        replace
      />
    );
  }

  const handleGithubLogin = async () => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      const user = await loginWithGithub();
      if (user) {
        navigate(
          targetPath && targetPath !== '/developer-portal' ? targetPath : '/developer-portal/insights',
          { replace: true }
        );
      }
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('GitHub sign-in was cancelled. Click the button below to try again.');
      } else if (code === 'auth/admin-restricted-operation') {
        setErrorMsg(
          'Firebase blocked creating this GitHub sign-in session (auth/admin-restricted-operation). In Firebase Console → Authentication → Settings → User actions, enable "Enable create (sign-up)" and save so authorized GitHub developers can sign in for the first time.'
        );
      } else if (code === 'auth/account-exists-with-different-credential') {
        setErrorMsg(
          'An existing Email/Password Firebase account already uses this email. In Firebase Console → Authentication → Settings → User account linking, select "Create multiple accounts for each identity provider" and save (existing Firebase users are kept).'
        );
      } else if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'GitHub Sign-In provider is not yet enabled in Firebase Console (Authentication → Sign-in method → GitHub).'
        );
      } else if (code === 'auth/unauthorized-domain') {
        setErrorMsg(
          'This domain is not authorized in Firebase Authentication Settings → Authorized domains.'
        );
      } else {
        setErrorMsg(err?.message || 'GitHub authentication failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col font-sans text-slate-800 relative overflow-hidden">
      {/* Subtle TrafficPulse Ocean-Blue Atmospheric Top Accent */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-blue-100/60 via-sky-50/40 to-transparent"
        aria-hidden="true"
      />

      {/* Minimal Top Bar matching Public Navbar */}
      <header className="relative z-10 bg-white/85 backdrop-blur-md border-b border-slate-200/90 h-14 px-4 sm:px-6 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 group">
          <img
            src="/logo/logo.svg"
            alt="TrafficPulse Logo"
            className="w-8 h-8 rounded-lg object-contain shadow-2xs group-hover:scale-105 transition-transform"
          />
          <span className="font-bold text-slate-900 text-base tracking-tight group-hover:text-blue-600 transition-colors">
            TrafficPulse
          </span>
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/80">
            Developer Portal
          </span>
        </Link>

        <Link
          to="/"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-blue-700 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Site</span>
        </Link>
      </header>

      {/* Centered Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-5">
          {/* Card */}
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-lg shadow-slate-200/60 overflow-hidden">
            {/* Top Ocean-Blue Accent Bar */}
            <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-sky-500 to-teal-500" />

            <div className="p-6 sm:p-8 space-y-6">
              {/* Brand & Title */}
              <div className="text-center space-y-2.5">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-50 border border-blue-200/80 flex items-center justify-center shadow-2xs">
                  <ShieldCheck className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                    TrafficPulse Internal Portal
                  </h1>
                  <p className="text-xs text-slate-500 mt-1">
                    Private Developer Console · GitHub OAuth Required
                  </p>
                </div>
              </div>

              {!firebaseConfigured && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
                  <p className="font-semibold">Firebase Web App Config Required</p>
                  <p className="text-amber-700 leading-relaxed">
                    Set <code className="font-mono font-semibold">VITE_FIREBASE_API_KEY</code> and related{' '}
                    <code className="font-mono font-semibold">VITE_FIREBASE_*</code> variables in{' '}
                    <code className="font-mono font-semibold">frontend/.env.local</code> or{' '}
                    <code className="font-mono font-semibold">frontend/.env.production</code> to enable GitHub sign-in.
                  </p>
                </div>
              )}

              {(errorMsg || authError) && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <span>{errorMsg || authError}</span>
                </div>
              )}

              <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-4 space-y-2 text-center">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-blue-200/80 text-[11px] font-semibold text-blue-700 shadow-2xs">
                  <Lock className="w-3 h-3 text-blue-600" />
                  GitHub Account Access Only
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Sign in with an authorized TrafficPulse GitHub account to access live telemetry,
                  RL policy controls, model evaluations, and prediction logs.
                </p>
              </div>

              <button
                type="button"
                onClick={handleGithubLogin}
                disabled={submitting || !firebaseConfigured}
                className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] disabled:opacity-50 text-white font-semibold text-sm transition flex items-center justify-center gap-2.5 shadow-sm shadow-blue-600/20 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    Verifying GitHub Account...
                  </>
                ) : (
                  <>
                    <GitHubIcon className="w-5 h-5 text-white" />
                    Continue with GitHub
                  </>
                )}
              </button>

              <div className="pt-3 border-t border-slate-100 text-center">
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Public access is restricted. Only pre-authorized GitHub developer accounts
                  verified by the server may enter the Developer Portal.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
