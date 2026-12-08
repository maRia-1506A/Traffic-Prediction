import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

export default function ProtectedDeveloperRoute({ children }) {
  const { isAuthorizedDeveloper, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex flex-col items-center justify-center gap-3 text-slate-600 px-4">
        <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-600">
          Verifying developer credentials...
        </p>
      </div>
    );
  }

  if (!isAuthorizedDeveloper) {
    return <Navigate to="/developer-portal" state={{ from: location }} replace />;
  }

  return children;
}
