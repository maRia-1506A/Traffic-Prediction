import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Target,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  BarChart2,
} from 'lucide-react';
import { fetchModelEvaluation } from '../../api.js';

let cachedModelEvaluation = null;

export default function ModelEvaluationPage() {
  const [evalData, setEvalData] = useState(() => cachedModelEvaluation);
  const [loading, setLoading] = useState(() => !cachedModelEvaluation);
  const [refreshing, setRefreshing] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [error, setError] = useState(null);
  const [matrixMode, setMatrixMode] = useState('binary'); // 'binary' | 'multiclass'
  const evalDataRef = useRef(cachedModelEvaluation);
  const retryTimerRef = useRef(null);

  const loadEvaluation = useCallback(async (silent = false) => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }

    const hasExisting = Boolean(evalDataRef.current);
    if (silent || hasExisting) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const data = await fetchModelEvaluation();
      cachedModelEvaluation = data;
      evalDataRef.current = data;
      setEvalData(data);
      setReconnecting(false);
    } catch (err) {
      const isAuthErr = err?.status === 401 || err?.status === 403;
      if (isAuthErr || !hasExisting) {
        if (!isAuthErr) {
          setReconnecting(true);
          retryTimerRef.current = setTimeout(() => {
            loadEvaluation(true);
          }, 6000);
        } else {
          setError(err.message || 'Authorization error.');
        }
      } else {
        // Keep displaying cached/loaded evaluation metrics smoothly during transient network hiccups
        setReconnecting(true);
        retryTimerRef.current = setTimeout(() => {
          loadEvaluation(true);
        }, 12000);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadEvaluation(Boolean(cachedModelEvaluation));
    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadEvaluation(true);
      }
    }, 60 * 1000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadEvaluation(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(intervalId);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadEvaluation]);

  if (loading && !evalData) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
        <p className="text-sm text-slate-600 font-medium">
          {reconnecting ? 'Waking backend & fetching model evaluation metrics...' : 'Loading Model Evaluation Metrics...'}
        </p>
      </div>
    );
  }

  if (!evalData && reconnecting) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center space-y-3 shadow-2xs">
        <div className="w-8 h-8 border-2 border-amber-200 border-t-amber-600 rounded-full animate-spin mx-auto" />
        <p className="text-sm font-semibold text-slate-800">Connecting to Evaluation Service...</p>
        <p className="text-xs text-slate-500">
          The backend container is waking up or syncing telemetry. Retrying automatically.
        </p>
      </div>
    );
  }

  const rl = evalData?.rl;
  const metrics = rl?.metrics || {};
  const errDist = metrics.error_distribution || {};
  const cm = metrics.confusion_matrix || {};
  const bin = cm.binary || {
    tp: 0, tn: 0, fp: 0, fn: 0,
    accuracy_pct: 0, precision_pct: 0, recall_pct: 0, specificity_pct: 0, f1_pct: 0, fpr_pct: 0, fnr_pct: 0,
  };
  const multi = cm.multiclass || {
    classes: ['Low', 'Medium', 'High'],
    matrix: { Low: { Low: 0, Medium: 0, High: 0 }, Medium: { Low: 0, Medium: 0, High: 0 }, High: { Low: 0, Medium: 0, High: 0 } },
    accuracy_pct: 0,
    macro_f1_pct: 0,
    per_class: [],
  };
  const reg = metrics.regression || {
    samples: 0, mae_min: 0, rmse_min: 0, mape_pct: 0, speed_mae_kmh: 0,
    accurate_within_15pct: 0, underestimated_count: 0, overestimated_count: 0,
  };
  const periods = metrics.period_breakdown || [];
  const dayBreakdown = metrics.day_type_breakdown || {
    weekday: { total: 0, success_rate_pct: 0, avg_error_pct: 0 },
    weekend: { total: 0, success_rate_pct: 0, avg_error_pct: 0 },
  };
  const dataset = evalData?.datasetSummary;
  const engines = evalData?.engines || {};

  const binTotal = Math.max(1, (bin.tp || 0) + (bin.tn || 0) + (bin.fp || 0) + (bin.fn || 0));
  const pctOf = (n) => `${((n / binTotal) * 100).toFixed(1)}%`;

  const biasTotal = Math.max(
    1,
    (reg.accurate_within_15pct || 0) + (reg.underestimated_count || 0) + (reg.overestimated_count || 0)
  );
  const underPct = Number((((reg.underestimated_count || 0) / biasTotal) * 100).toFixed(1));
  const accPct = Number((((reg.accurate_within_15pct || 0) / biasTotal) * 100).toFixed(1));
  const overPct = Number((((reg.overestimated_count || 0) / biasTotal) * 100).toFixed(1));

  const lastEvalLabel = metrics.last_evaluated_at
    ? new Date(metrics.last_evaluated_at).toLocaleString('en-GB', {
        timeZone: 'Asia/Dhaka',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200/80 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Model Evaluation &amp; Diagnostic Matrix
              </h1>
              {reconnecting ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                  Syncing · Retrying
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live · Auto-sync 60s
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Confusion matrix (TP, TN, FP, FN), classification scores, regression error metrics, and RL policy calibration.
            </p>
            <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
              Last evaluated: <span className="text-slate-600 font-medium">{lastEvalLabel} (BST)</span>
              {' · '}
              24h live updates: <span className="text-slate-600 font-medium">{(metrics.evaluated_last_24h ?? 0).toLocaleString()}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadEvaluation(true)}
          disabled={loading || refreshing}
          className="px-4 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 flex items-center gap-1.5 cursor-pointer self-start md:self-auto shadow-2xs transition disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading || refreshing ? 'animate-spin text-blue-600' : 'text-slate-500'}`} />
          {loading || refreshing ? 'Refreshing...' : 'Refresh Evaluation'}
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
          {error}
        </div>
      )}

      {/* Primary ML & RL KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Accuracy</p>
          <p className="text-2xl font-bold tabular-nums text-slate-900 mt-1">{bin.accuracy_pct}%</p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {(bin.tp + bin.tn).toLocaleString()} / {(cm.total_classified ?? 0).toLocaleString()} correct
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">F1-Score (Binary)</p>
          <p className="text-2xl font-bold tabular-nums text-blue-600 mt-1">{bin.f1_pct}%</p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            P: {bin.precision_pct}% · R: {bin.recall_pct}%
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">ETA MAE / RMSE</p>
          <p className="text-2xl font-bold tabular-nums text-slate-900 mt-1">{reg.mae_min}m</p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            RMSE: {reg.rmse_min} min
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Mean Abs % Error</p>
          <p className="text-2xl font-bold tabular-nums text-slate-900 mt-1">{metrics.average_error_pct ?? 0}%</p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Speed MAE: {reg.speed_mae_kmh} km/h
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Mean RL Reward</p>
          <p className="text-2xl font-bold tabular-nums text-slate-900 mt-1">
            {metrics.average_reward >= 0 ? `+${metrics.average_reward ?? 0}` : metrics.average_reward}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Success Rate: {metrics.success_rate_pct ?? 0}%
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Corpus &amp; Q-States</p>
          <p className="text-2xl font-bold tabular-nums text-slate-900 mt-1">
            {dataset?.totalRecords ? dataset.totalRecords.toLocaleString() : '—'}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Policy States: {metrics.policy_states_count ?? 0}
          </p>
        </div>
      </div>

      {/* ── Confusion Matrix & Classification Diagnostics ─────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Confusion Matrix (7 cols) */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Confusion Matrix</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Predicted vs. ground truth across {(cm.total_classified ?? 0).toLocaleString()} verified episodes (OSRM &amp; Google Routes).
              </p>
            </div>

            <div className="inline-flex bg-slate-100 p-0.5 rounded-lg border border-slate-200/80 text-xs shrink-0 self-start sm:self-center">
              <button
                type="button"
                onClick={() => setMatrixMode('binary')}
                className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer whitespace-nowrap ${
                  matrixMode === 'binary' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Binary (2×2)
              </button>
              <button
                type="button"
                onClick={() => setMatrixMode('multiclass')}
                className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer whitespace-nowrap ${
                  matrixMode === 'multiclass' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                3-Class (3×3)
              </button>
            </div>
          </div>

          {matrixMode === 'binary' ? (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full table-fixed border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="w-1/4 p-3.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-r border-slate-200">
                      Actual \ Predicted
                    </th>
                    <th className="w-[37.5%] p-3.5 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-700 border-r border-slate-200">
                      Predicted: Congested
                    </th>
                    <th className="w-[37.5%] p-3.5 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-700">
                      Predicted: Free-Flow
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <th className="p-4 bg-slate-50/70 border-r border-slate-200 align-middle font-normal">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Actual</p>
                      <p className="text-xs font-bold text-slate-800 mt-0.5">Congested</p>
                      <p className="text-[11px] text-slate-500">Med / High</p>
                    </th>

                    {/* TP */}
                    <td className="p-5 bg-emerald-50/45 border-r border-slate-200 align-top">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                          True Positive (TP)
                        </span>
                        <span className="text-xs font-mono font-semibold text-emerald-700 tabular-nums">
                          {pctOf(bin.tp)}
                        </span>
                      </div>
                      <p className="text-3xl font-bold text-slate-900 tabular-nums mt-2">
                        {bin.tp.toLocaleString()}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Correctly flagged congestion
                      </p>
                    </td>

                    {/* FN */}
                    <td className="p-5 bg-white align-top">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                          False Negative (FN)
                        </span>
                        <span className="text-xs font-mono font-semibold text-rose-600 tabular-nums">
                          {pctOf(bin.fn)}
                        </span>
                      </div>
                      <p className="text-3xl font-bold text-slate-900 tabular-nums mt-2">
                        {bin.fn.toLocaleString()}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Missed congestion event
                      </p>
                    </td>
                  </tr>

                  <tr>
                    <th className="p-4 bg-slate-50/70 border-r border-slate-200 align-middle font-normal">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Actual</p>
                      <p className="text-xs font-bold text-slate-800 mt-0.5">Free-Flow</p>
                      <p className="text-[11px] text-slate-500">Low</p>
                    </th>

                    {/* FP */}
                    <td className="p-5 bg-white border-r border-slate-200 align-top">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                          False Positive (FP)
                        </span>
                        <span className="text-xs font-mono font-semibold text-amber-700 tabular-nums">
                          {pctOf(bin.fp)}
                        </span>
                      </div>
                      <p className="text-3xl font-bold text-slate-900 tabular-nums mt-2">
                        {bin.fp.toLocaleString()}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        False congestion alert
                      </p>
                    </td>

                    {/* TN */}
                    <td className="p-5 bg-blue-50/45 align-top">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                          True Negative (TN)
                        </span>
                        <span className="text-xs font-mono font-semibold text-blue-700 tabular-nums">
                          {pctOf(bin.tn)}
                        </span>
                      </div>
                      <p className="text-3xl font-bold text-slate-900 tabular-nums mt-2">
                        {bin.tn.toLocaleString()}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Correctly cleared flow
                      </p>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-4">
              {/* 3x3 Matrix */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-center text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="p-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-r border-slate-200">
                        Actual \ Predicted
                      </th>
                      {multi.classes.map((cls) => (
                        <th
                          key={cls}
                          className="p-3 text-[11px] font-semibold uppercase tracking-wider text-slate-700 border-r last:border-r-0 border-slate-200"
                        >
                          Pred: {cls}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {multi.classes.map((actCls) => (
                      <tr key={actCls}>
                        <td className="p-3 text-left font-semibold text-slate-700 bg-slate-50/70 border-r border-slate-200">
                          Actual: {actCls}
                        </td>
                        {multi.classes.map((predCls) => {
                          const val = multi.matrix?.[actCls]?.[predCls] ?? 0;
                          const isDiag = actCls === predCls;
                          return (
                            <td
                              key={predCls}
                              className={`p-3.5 border-r last:border-r-0 border-slate-200 font-mono tabular-nums ${
                                isDiag
                                  ? 'bg-emerald-50/60 text-slate-900 font-bold text-base'
                                  : val > 0
                                    ? 'bg-white text-slate-700 font-medium'
                                    : 'bg-white text-slate-400'
                              }`}
                            >
                              {val.toLocaleString()}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Per-Class TP/FP/FN/Precision/Recall/F1 */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Class</th>
                      <th className="py-2.5 px-3">TP</th>
                      <th className="py-2.5 px-3">FP</th>
                      <th className="py-2.5 px-3">FN</th>
                      <th className="py-2.5 px-3">Precision</th>
                      <th className="py-2.5 px-3">Recall</th>
                      <th className="py-2.5 px-3">F1</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-slate-700">
                    {(multi.per_class || []).map((row) => (
                      <tr key={row.label}>
                        <td className="py-2.5 px-3 font-sans font-semibold text-slate-900">{row.label}</td>
                        <td className="py-2.5 px-3 text-slate-900 font-semibold">{row.tp}</td>
                        <td className="py-2.5 px-3 text-slate-600">{row.fp}</td>
                        <td className="py-2.5 px-3 text-slate-600">{row.fn}</td>
                        <td className="py-2.5 px-3">{row.precision_pct}%</td>
                        <td className="py-2.5 px-3">{row.recall_pct}%</td>
                        <td className="py-2.5 px-3 font-semibold text-blue-700">{row.f1_pct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-700">
                <span>Exact 3-Class Accuracy: <b className="text-slate-900 tabular-nums">{multi.accuracy_pct}%</b></span>
                <span>Macro F1-Score: <b className="text-slate-900 tabular-nums">{multi.macro_f1_pct}%</b></span>
              </div>
            </div>
          )}
        </div>

        {/* Right: Derived Classification Scores & ETA Bias (5 cols) */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Classification Diagnostics
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Standard binary metrics derived from the confusion matrix.
              </p>
            </div>

            <div className="space-y-3.5">
              {[
                { label: 'Precision (PPV)', val: bin.precision_pct, formula: 'TP / (TP + FP)' },
                { label: 'Recall / Sensitivity (TPR)', val: bin.recall_pct, formula: 'TP / (TP + FN)' },
                { label: 'Specificity (TNR)', val: bin.specificity_pct, formula: 'TN / (TN + FP)' },
                { label: 'F1-Score (Harmonic Mean)', val: bin.f1_pct, formula: '2·P·R / (P + R)' },
              ].map((item) => (
                <div key={item.label} className="space-y-1.5" title={item.formula}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {item.label}
                      <span className="ml-1.5 text-[11px] font-mono text-slate-400">({item.formula})</span>
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">{item.val}%</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, item.val)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-xl bg-slate-50/80 border border-slate-200 p-3.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">False Alarm (FPR)</p>
                </div>
                <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">{bin.fpr_pct}%</p>
                <p className="text-[11px] font-mono text-slate-400 mt-0.5">FP / (FP + TN)</p>
              </div>
              <div className="rounded-xl bg-slate-50/80 border border-slate-200 p-3.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Miss Rate (FNR)</p>
                </div>
                <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">{bin.fnr_pct}%</p>
                <p className="text-[11px] font-mono text-slate-400 mt-0.5">FN / (FN + TP)</p>
              </div>
            </div>
          </div>

          {/* ETA Bias Distribution */}
          <div className="pt-4 border-t border-slate-200/80 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">ETA Directional Bias ({reg.samples} samples)</span>
              <span className="font-mono text-[11px] text-slate-500">±15% tolerance</span>
            </div>
            <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-100">
              <div className="bg-amber-400 h-full" style={{ width: `${underPct}%` }} title={`Underestimated: ${underPct}%`} />
              <div className="bg-emerald-500 h-full" style={{ width: `${accPct}%` }} title={`Accurate (±15%): ${accPct}%`} />
              <div className="bg-blue-600 h-full" style={{ width: `${overPct}%` }} title={`Overestimated: ${overPct}%`} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                Optimistic: <b className="text-slate-900">{reg.underestimated_count}</b> ({underPct}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Accurate: <b className="text-slate-900">{reg.accurate_within_15pct}</b> ({accPct}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-600" />
                Conservative: <b className="text-slate-900">{reg.overestimated_count}</b> ({overPct}%)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Segmented Diagnostics: Time-of-Day & Weekday/Weekend ───────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Time-of-Day Breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" />
            Performance by Time-of-Day Period
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {periods.map((p) => (
              <div key={p.key} className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">{p.label}</span>
                  <span className="text-[11px] font-mono text-slate-500">{p.total} ep</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-lg font-extrabold text-emerald-600">{p.success_rate_pct}%</span>
                  <span className="text-[11px] font-mono text-slate-600">
                    Err: <b>{p.avg_error_pct}%</b> · R: <b>{p.avg_reward >= 0 ? `+${p.avg_reward}` : p.avg_reward}</b>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Weekday vs Weekend + Error Tiers */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-600" />
            Bangladesh Calendar Split &amp; Error Tiers
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-blue-50/60 border border-blue-200/80 p-3.5">
              <p className="text-[11px] font-bold uppercase text-blue-700">Workdays (Sun–Thu)</p>
              <p className="text-xl font-extrabold text-slate-900 mt-1">{dayBreakdown.weekday.success_rate_pct}%</p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {dayBreakdown.weekday.total} episodes · Avg Err {dayBreakdown.weekday.avg_error_pct}%
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50/60 border border-emerald-200/80 p-3.5">
              <p className="text-[11px] font-bold uppercase text-emerald-700">Weekend (Fri–Sat)</p>
              <p className="text-xl font-extrabold text-slate-900 mt-1">{dayBreakdown.weekend.success_rate_pct}%</p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {dayBreakdown.weekend.total} episodes · Avg Err {dayBreakdown.weekend.avg_error_pct}%
              </p>
            </div>
          </div>

          <div className="space-y-2 text-xs pt-1">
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
                    <span className="font-mono">{row.count} ({pct}%)</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${row.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── External Engine & Telemetry Health ─────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-3.5 shadow-2xs">
        <h2 className="text-sm font-bold text-slate-900">External Engine &amp; Telemetry Health</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {[
            {
              name: 'Google Routes API',
              ok: Boolean(engines?.googleRoutesApi?.status),
              detail: `${engines?.googleRoutesApi?.status || 'Unknown'} · ${engines?.googleRoutesApi?.keyPoolSize ?? 0} keys`,
            },
            {
              name: 'OpenWeatherMap',
              ok: Boolean(engines?.openWeatherMap?.status),
              detail: engines?.openWeatherMap?.status || 'Unknown',
            },
            {
              name: 'OSM Road Topology',
              ok: Boolean(engines?.osmRoadNetwork?.status),
              detail: engines?.osmRoadNetwork?.status || 'Unknown',
            },
          ].map((svc) => (
            <div
              key={svc.name}
              className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-3.5 flex flex-col justify-between gap-1.5 min-w-0"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 truncate">{svc.name}</span>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    svc.ok ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                />
              </div>
              <p className="text-xs font-mono text-slate-600 truncate" title={svc.detail}>
                {svc.detail}
              </p>
            </div>
          ))}

          <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-3.5 flex flex-col justify-between gap-1.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 truncate">Supabase PostgreSQL</span>
              {evalData?.database?.connected ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <XCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              )}
            </div>
            <p
              className={`text-xs font-mono truncate ${
                evalData?.database?.connected ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'
              }`}
              title={
                evalData?.database?.connected
                  ? `Connected · ${evalData.database.region}`
                  : 'Local CSV Mode'
              }
            >
              {evalData?.database?.connected
                ? `Connected · ${evalData.database.region}`
                : 'Local CSV Mode'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
