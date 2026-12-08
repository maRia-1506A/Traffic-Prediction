import React, { useEffect, useState, useCallback } from 'react';
import { ScrollText, RefreshCw } from 'lucide-react';
import { fetchPredictionLogs } from '../../api.js';

let cachedPredictionLogs = null;

export default function PredictionLogsPage() {
  const [logs, setLogs] = useState(
    () => cachedPredictionLogs || { journeyLogs: [], evaluationLogs: [], databaseConnected: false }
  );
  const [activeTab, setActiveTab] = useState('evaluations'); // 'evaluations' | 'journeys'
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(() => !cachedPredictionLogs);
  const [error, setError] = useState(null);

  const loadLogs = useCallback(async () => {
    if (!cachedPredictionLogs) setLoading(true);
    setError(null);
    try {
      const res = await fetchPredictionLogs(100);
      const nextLogs = {
        journeyLogs: res?.journeyLogs || [],
        evaluationLogs: res?.evaluationLogs || [],
        databaseConnected: Boolean(res?.databaseConnected),
      };
      cachedPredictionLogs = nextLogs;
      setLogs(nextLogs);
    } catch (err) {
      if (!cachedPredictionLogs) {
        setError(err.message || 'Failed to load prediction logs.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filteredEvaluations = logs.evaluationLogs.filter((e) =>
    statusFilter === 'ALL' ? true : e.status === statusFilter
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ScrollText className="w-5 h-5 text-indigo-600" />
            Prediction &amp; Verification Logs
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Audit trail of public journey predictions and autonomous RL ground-truth verification records stored in Supabase PostgreSQL.
          </p>
        </div>

        <button
          type="button"
          onClick={loadLogs}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 flex items-center gap-1.5 cursor-pointer self-start md:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Logs
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
          {error}
        </div>
      )}

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('evaluations')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'evaluations' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            RL Evaluation Feed ({logs.evaluationLogs.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('journeys')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'journeys' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Public Journey Queries ({logs.journeyLogs.length})
          </button>
        </div>

        {activeTab === 'evaluations' && (
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1 text-xs">
            {['ALL', 'SUCCESS', 'FAIL', 'PENDING'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  statusFilter === s ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          {activeTab === 'evaluations' ? (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Route</th>
                  <th className="py-3 px-4">Predicted</th>
                  <th className="py-3 px-4">Actual</th>
                  <th className="py-3 px-4">Error %</th>
                  <th className="py-3 px-4">Reward</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Recorded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredEvaluations.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono text-slate-500">#{row.id}</td>
                    <td className="py-2.5 px-4 font-semibold">
                      {row.from_location} → {row.to_location}
                    </td>
                    <td className="py-2.5 px-4 font-mono">
                      {row.predicted_time_min ?? '—'}m ({row.predicted_level})
                    </td>
                    <td className="py-2.5 px-4 font-mono">
                      {row.actual_time_min != null ? `${row.actual_time_min}m (${row.actual_level})` : 'Awaiting'}
                    </td>
                    <td className="py-2.5 px-4 font-mono">
                      {row.error_pct != null ? `${row.error_pct}%` : '—'}
                    </td>
                    <td className="py-2.5 px-4 font-mono">
                      {row.reward != null ? (row.reward >= 0 ? `+${row.reward}` : row.reward) : '—'}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          row.status === 'SUCCESS'
                            ? 'bg-emerald-100 text-emerald-800'
                            : row.status === 'FAIL'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-500">
                      {row.created_at ? new Date(row.created_at).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))}
                {filteredEvaluations.length === 0 && !loading && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      No evaluation records matched.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">From</th>
                  <th className="py-3 px-4">To</th>
                  <th className="py-3 px-4">Predicted Level</th>
                  <th className="py-3 px-4">Travel Time</th>
                  <th className="py-3 px-4">Delay</th>
                  <th className="py-3 px-4">Distance</th>
                  <th className="py-3 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {logs.journeyLogs.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono text-slate-500">#{row.id}</td>
                    <td className="py-2.5 px-4 font-medium">{row.from_location}</td>
                    <td className="py-2.5 px-4 font-medium">{row.to_location}</td>
                    <td className="py-2.5 px-4 font-semibold">{row.predicted_level || '—'}</td>
                    <td className="py-2.5 px-4 font-mono">{row.travel_time_min ?? '—'} min</td>
                    <td className="py-2.5 px-4 font-mono">+{row.traffic_delay_min ?? 0} min</td>
                    <td className="py-2.5 px-4 font-mono">{row.distance_km ?? '—'} km</td>
                    <td className="py-2.5 px-4 text-slate-500">
                      {row.created_at ? new Date(row.created_at).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))}
                {logs.journeyLogs.length === 0 && !loading && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      No public journey logs recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

