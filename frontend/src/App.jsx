import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';
import TrafficJourneyPredictor from './components/TrafficJourneyPredictor.jsx';
import AboutPage from './components/AboutPage.jsx';

const ExploreMap = lazy(() => import('./components/ExploreMap.jsx'));
const DeveloperLayout = lazy(() => import('./layouts/DeveloperLayout.jsx'));
const TrafficInsights = lazy(() => import('./components/TrafficInsights.jsx'));
const ReinforcementPage = lazy(() => import('./components/ReinforcementPage.jsx'));
const DhakaBusDirectory = lazy(() => import('./components/DhakaBusDirectory.jsx'));
const DeveloperLoginPage = lazy(() => import('./components/dev/DeveloperLoginPage.jsx'));
const ProtectedDeveloperRoute = lazy(() => import('./components/dev/ProtectedDeveloperRoute.jsx'));
const ModelEvaluationPage = lazy(() => import('./components/dev/ModelEvaluationPage.jsx'));
const DatasetManagementPage = lazy(() => import('./components/dev/DatasetManagementPage.jsx'));
const PredictionLogsPage = lazy(() => import('./components/dev/PredictionLogsPage.jsx'));

function PageLoader() {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="w-7 h-7 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* ── 1. Public User Website (No Authentication, Public Navbar Only) ── */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<TrafficJourneyPredictor />} />
              <Route path="/explore-map" element={<ExploreMap />} />
              <Route path="/map" element={<Navigate to="/explore-map" replace />} />
              <Route path="/bus-routes" element={<DhakaBusDirectory />} />
              <Route path="/buses" element={<Navigate to="/bus-routes" replace />} />
              <Route path="/about" element={<AboutPage />} />
            </Route>

            {/* ── 2. Private Developer Portal (Hidden Route + Firebase Auth + Server Verify) ── */}
            <Route path="/developer-portal">
              <Route index element={<DeveloperLoginPage />} />
              <Route
                element={
                  <ProtectedDeveloperRoute>
                    <DeveloperLayout />
                  </ProtectedDeveloperRoute>
                }
              >
                <Route path="dashboard" element={<Navigate to="/developer-portal/insights" replace />} />
                <Route path="insights" element={<TrafficInsights />} />
                <Route path="rl-engine" element={<ReinforcementPage />} />
                <Route path="evaluation" element={<ModelEvaluationPage />} />
                <Route path="datasets" element={<DatasetManagementPage />} />
                <Route path="logs" element={<PredictionLogsPage />} />
                <Route path="*" element={<Navigate to="/developer-portal/insights" replace />} />
              </Route>
            </Route>

            {/* Catch-all: return unknown paths to Public Home */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}
