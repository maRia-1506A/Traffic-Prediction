import React, { useEffect, useState, useCallback } from 'react';
import {
  Target,
  Play,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Activity,
  Cpu,
} from 'lucide-react';
import {
  fetchModelEvaluation,
  evaluateRlNow,
  run10HourSimulationApi,
  trainRlRealLife,
} from '../../api.js';

export default function ModelEvaluationPage() {
  const [evalData, setEvalData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionBusy, setActionBusy] = useState('');
  const [actionResult, setActionResult] = useState(null);

  const loadEvaluation = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchModelEvaluation();
      setEvalData(data);
    } catch (err) {
      setError(err.message || 'Failed to load model evaluation telemetry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvaluation();
  }, [loadEvaluation]);

  const handleEvaluatePending = async () => {
    setActionBusy('evaluate');
    setActionResult(null);
    try {
      const res = await evaluateRlNow(null, 5);
      setActionResult({
        title: 'Ground-Truth Evaluation Completed',
        summary: res?.message || `Evaluated ${res?.evaluated ?? 0} pending episodes.`,
        details: res,
      });
      await loadEvaluation();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionBusy('');
    }
  };

  const handle10HourSim = async () => {
    setActionBusy('sim10h');
    setActionResult(null);
    try {
      const res = await run10HourSimulationApi({ corridorsCount: 10, startHour: 8, hoursCount: 10 });
      setActionResult({
        title: '10-Hour Corridor Simulation Completed',
        summary: `Simulated ${res?.total_episodes ?? 'multiple'} episodes across ${res?.corridors_trained ?? 10} corridors.`,
        details: res,
      });
      await loadEvaluation();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionBusy('');
    }
  };

  const handleRealLifeTrain = async () => {
    setActionBusy('reallife');
    setActionResult(null);
    try {
      const res = await trainRlRealLife(500);
      setActionResult({
        title: 'Historical Dataset RL Calibration Completed',
        summary: `Episodes: ${res?.total_episodes ?? 500} · Success Rate: ${res?.overall_success_rate_pct ?? '—'}% · Mean Reward: ${res?.average_reward ?? '—'}`,
        details: res,
      });
      await loadEvaluation();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionBusy('');
    }
  };

  if (loading && !evalData) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
        <p className="text-sm text-slate-600 font-medium">Loading Model Evaluation Metrics...</p>
      </div>
    );
  }

  const rl = evalData?.rl;
  const metrics = rl?.metrics || {};
  const errDist = metrics.error_distribution || {};
  const dataset = evalData?.datasetSummary;
  const engines = evalData?.engines || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Target className="w-5 h-5 text-indigo-600" />
            Model Evaluation &amp; Calibration Controls
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Inspect prediction accuracy, error tiers, and trigger controlled Reinforcement Learning calibration cycles.
          </p>
        </div>

        <button
          type="button"
          onClick={loadEvaluation}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 flex items-center gap-1.5 cursor-pointer self-start md:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Evaluation
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
          {error}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold uppercase text-slate-400">Success Rate</p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">
            {metrics.success_rate_pct ?? 0}%
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {metrics.success_count ?? 0} of {metrics.total_evaluations ?? 0} episodes
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold uppercase text-slate-400">Mean Abs Error</p>
          <p className="text-2xl font-extrabold text-amber-600 mt-1">
            {metrics.average_error_pct ?? 0}%
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Against OSRM / Google Routes</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold uppercase text-slate-400">Mean RL Reward</p>
          <p className="text-2xl font-extrabold text-indigo-600 mt-1">
            {metrics.average_reward >= 0 ? `+${metrics.average_reward ?? 0}` : metrics.average_reward}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Q-Learning reward scale [-1, +1]</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold uppercase text-slate-400">Training Corpus</p>
          <p className="text-2xl font-extrabold text-slate-800 mt-1">
            {dataset?.totalRecords ? dataset.totalRecords.toLocaleString() : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Avg Speed: {dataset?.avgSpeedKmh ?? '—'} km/h
          </p>
        </div>
      </div>

      {/* Action Triggers */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-indigo-600" />
          Evaluation &amp; Training Actions
        </h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={Boolean(actionBusy)}
            onClick={handleEvaluatePending}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {actionBusy === 'evaluate' ? 'Evaluating Pending...' : 'Verify Pending Predictions Now'}
          </button>

          <button
            type="button"
            disabled={Boolean(actionBusy)}
            onClick={handle10HourSim}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5" />
            {actionBusy === 'sim10h' ? 'Running 10h Sim...' : 'Run 10-Hour Policy Simulation'}
          </button>

          <button
            type="button"
            disabled={Boolean(actionBusy)}
            onClick={handleRealLifeTrain}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {actionBusy === 'reallife' ? 'Training 500 Episodes...' : 'Calibrate on Historical Data (500 Episodes)'}
          </button>
        </div>

        {actionResult && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1">
            <p className="font-bold">{actionResult.title}</p>
            <p>{actionResult.summary}</p>
          </div>
        )}
      </div>

      {/* Error Tier Breakdown & Engine Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-sm font-bold text-slate-800">Error Tier Distribution</h2>
          <div className="space-y-2.5 text-xs">
            {[
              { label: 'Ultra High Accuracy (≤ 5% error)', count: errDist.under_5_pct || 0, color: 'bg-emerald-500' },
              { label: 'High Accuracy (5% – 15% error)', count: errDist.five_to_15_pct || 0, color: 'bg-blue-500' },
              { label: 'Moderate Error (15% – 25% error)', count: errDist.fifteen_to_25_pct || 0, color: 'bg-amber-500' },
              { label: 'Significant Divergence (> 25% error)', count: errDist.over_25_pct || 0, color: 'bg-rose-500' },
            ].map((row) => {
              const tot = Math.max(1, metrics.total_evaluations || 1);
              const pct = Math.round((row.count / tot) * 100);
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>{row.label}</span>
                    <span>{row.count} ({pct}%)</span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${row.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-sm font-bold text-slate-800">External Engine &amp; Telemetry Health</h2>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
              <span className="font-medium text-slate-700">Google Routes API Pool</span>
              <span className="font-mono text-slate-800">
                {engines?.googleRoutesApi?.status || 'Unknown'} (Keys: {engines?.googleRoutesApi?.keyPoolSize ?? 0})
              </span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
              <span className="font-medium text-slate-700">OpenWeatherMap Feed</span>
              <span className="font-mono text-slate-800">
                {engines?.openWeatherMap?.status || 'Unknown'}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
              <span className="font-medium text-slate-700">OSM Road Topology</span>
              <span className="font-mono text-slate-800">
                {engines?.osmRoadNetwork?.status || 'Unknown'}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
              <span className="font-medium text-slate-700">Supabase PostgreSQL</span>
              <span className="inline-flex items-center gap-1 font-semibold">
                {evalData?.database?.connected ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Connected ({evalData.database.region})</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-3.5 h-3.5 text-amber-600" />
                    <span className="text-amber-700">Local CSV Mode</span>
                  </>
                )}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

