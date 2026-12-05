import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';

export default function PublicLayout() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white mt-auto py-5 px-4">
        <div className="max-w-6xl mx-auto text-center space-y-1.5">
          <div className="flex items-center justify-center gap-2">
            <img
              src="/logo/logo.svg"
              alt="TrafficPulse Logo"
              className="w-5 h-5 rounded-md object-contain shadow-2xs"
            />
            <p className="text-sm font-semibold text-slate-800">TrafficPulse</p>
          </div>
          <p className="text-xs text-slate-400">
            Dhaka Traffic Prediction &amp; Route Advisory · Interactive Street Maps &amp; Congestion Forecasts
          </p>
        </div>
      </footer>
    </div>
  );
}

