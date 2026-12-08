import React, { useEffect, useState, useCallback } from 'react';
import { Database, HardDrive, Server, RefreshCw, Map as MapIcon } from 'lucide-react';
import {
  fetchArchives,
  fetchRouteAnalytics,
  fetchDatabaseStatus,
  fetchRoadSummary,
  fetchServerInfo,
} from '../../api.js';

export default function DatasetManagementPage() {
  const [archives, setArchives] = useState([]);
  const [routeAnalytics, setRouteAnalytics] = useState([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [dbStatus, setDbStatus] = useState(null);
  const [roadSummary, setRoadSummary] = useState(null);
  const [serverInfo, setServerInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [archRes, analyticsRes, dbRes, roadRes, srvRes] = await Promise.all([
        fetchArchives(),
        fetchRouteAnalytics(),
        fetchDatabaseStatus(),
        fetchRoadSummary(),
        fetchServerInfo(),
      ]);
      setArchives(archRes?.archives || []);
      setRouteAnalytics(analyticsRes?.routes || []);
      setTotalRecords(analyticsRes?.totalRecords || 0);
      setDbStatus(dbRes);
      setRoadSummary(roadRes?.data || roadRes);
      setServerInfo(srvRes?.server || null);
    } catch (err) {
      setError(err.message || 'Failed to load dataset & system metadata.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Database className="w-5 h-5 text-indigo-600" />
            Dataset &amp; Infrastructure Management
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Inspect historical CSV archives, Supabase PostgreSQL snapshots, OSM road graph topology, and backend runtime health.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 flex items-center gap-1.5 cursor-pointer self-start md:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Datasets
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase">
            <Database className="w-4 h-4 text-emerald-600" />
            PostgreSQL (Supabase)
          </div>
          <p className="text-lg font-bold text-slate-900">
            {dbStatus?.connected ? 'Connected' : 'Local CSV Fallback'}
          </p>
          <p className="text-xs text-slate-500">
            {dbStatus?.connected
              ? `Snapshots: ${dbStatus.traffic_records_count ?? 0} · ${dbStatus.region}`
              : dbStatus?.error || 'Database client inactive'}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase">
            <MapIcon className="w-4 h-4 text-blue-600" />
            OSM Road Topology
          </div>
          <p className="text-lg font-bold text-slate-900">
            {roadSummary?.totalWays?.toLocaleString?.() || roadSummary?.totalWays || '—'} Ways
          </p>
          <p className="text-xs text-slate-500">
            Total Indexed Observations: {totalRecords.toLocaleString()}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase">
            <Server className="w-4 h-4 text-indigo-600" />
            Backend Node Runtime
          </div>
          <p className="text-lg font-bold text-slate-900">
            {serverInfo?.node_version || '—'}
          </p>
          <p className="text-xs text-slate-500">
            RSS: {serverInfo?.memory?.rss_mb ?? '—'} MB · Uptime: {serverInfo?.uptime_seconds ?? 0}s
          </p>
        </div>
      </div>

      {/* CSV Archives */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-indigo-600" />
            Historical CSV Dataset Files ({archives.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Filename</th>
                <th className="py-3 px-4">Size (MB)</th>
                <th className="py-3 px-4">Last Modified</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {archives.map((a) => (
                <tr key={a.filename} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono font-semibold text-indigo-700">{a.filename}</td>
                  <td className="py-3 px-4">{a.size_mb} MB</td>
                  <td className="py-3 px-4 text-slate-500">
                    {a.modified ? new Date(a.modified).toLocaleString() : '—'}
                  </td>
                </tr>
              ))}
              {archives.length === 0 && !loading && (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-slate-400">
                    No CSV archives found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Top Corridors by Data Volume */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">
            Corridor Dataset Coverage (Top 25 by Observation Count)
          </h2>
          <span className="text-xs font-mono text-slate-500">
            {routeAnalytics.length} corridors indexed
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Corridor</th>
                <th className="py-3 px-4">Observations</th>
                <th className="py-3 px-4">Avg Speed</th>
                <th className="py-3 px-4">Congestion %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {routeAnalytics.slice(0, 25).map((r) => (
                <tr key={r.route_id || r.route_code || r.name} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono font-bold text-blue-600">{r.route_code}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-800">{r.name || r.route_name || r.label || r.route_id || '—'}</td>
                  <td className="py-2.5 px-4 font-mono">{(r.total ?? r.count ?? r.value ?? 0).toLocaleString()}</td>
                  <td className="py-2.5 px-4 font-mono">{r.avg_speed ?? r.avgSpeed ?? '—'} km/h</td>
                  <td className="py-2.5 px-4 font-mono">{r.congestion_pct ?? r.pct ?? '—'}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

