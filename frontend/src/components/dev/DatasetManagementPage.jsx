import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Database,
  HardDrive,
  Server,
  RefreshCw,
  Map as MapIcon,
  Table,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import {
  fetchArchives,
  fetchRouteAnalytics,
  fetchDatabaseStatus,
  fetchRoadSummary,
  fetchServerInfo,
  fetchCsvTablePage,
} from '../../api.js';

let cachedDatasetState = null;
const PAGE_SIZE = 100;

export default function DatasetManagementPage() {
  const [archives, setArchives] = useState(() => cachedDatasetState?.archives || []);
  const [routeAnalytics, setRouteAnalytics] = useState(() => cachedDatasetState?.routeAnalytics || []);
  const [totalRecords, setTotalRecords] = useState(() => cachedDatasetState?.totalRecords || 0);
  const [dbStatus, setDbStatus] = useState(() => cachedDatasetState?.dbStatus || null);
  const [roadSummary, setRoadSummary] = useState(() => cachedDatasetState?.roadSummary || null);
  const [serverInfo, setServerInfo] = useState(() => cachedDatasetState?.serverInfo || null);
  const [loading, setLoading] = useState(() => !cachedDatasetState);
  const [error, setError] = useState(null);

  // CSV Table Explorer state (100 rows per page)
  const [selectedCsvFile, setSelectedCsvFile] = useState(
    () => cachedDatasetState?.selectedCsvFile || ''
  );
  const [csvPage, setCsvPage] = useState(1);
  const [csvSearchInput, setCsvSearchInput] = useState('');
  const [csvSearchQuery, setCsvSearchQuery] = useState('');
  const [csvTableData, setCsvTableData] = useState(() => cachedDatasetState?.csvTableData || null);
  const [csvLoading, setCsvLoading] = useState(false);
  const [csvError, setCsvError] = useState(null);
  const [jumpInput, setJumpInput] = useState('');
  const explorerRef = useRef(null);

  const loadCsvPreview = useCallback(async (file, page = 1, search = '') => {
    if (!file) return;
    setCsvLoading(true);
    setCsvError(null);
    try {
      const res = await fetchCsvTablePage({
        file,
        page,
        limit: PAGE_SIZE,
        search,
      });
      setCsvTableData(res);
      setCsvPage(res.page || page);
      if (cachedDatasetState) {
        cachedDatasetState.selectedCsvFile = file;
        cachedDatasetState.csvTableData = res;
      }
    } catch (err) {
      setCsvError(err.message || `Failed to load ${file}`);
    } finally {
      setCsvLoading(false);
    }
  }, []);

  const loadAll = useCallback(async () => {
    if (!cachedDatasetState) setLoading(true);
    setError(null);
    try {
      const [archRes, analyticsRes, dbRes, roadRes, srvRes] = await Promise.all([
        fetchArchives(),
        fetchRouteAnalytics(),
        fetchDatabaseStatus(),
        fetchRoadSummary(),
        fetchServerInfo(),
      ]);
      const archList = archRes?.archives || [];
      const defaultFile =
        selectedCsvFile ||
        archList.find((a) => a.filename === 'traffic_data.csv')?.filename ||
        archList[0]?.filename ||
        '';
      const nextState = {
        archives: archList,
        routeAnalytics: analyticsRes?.routes || [],
        totalRecords: analyticsRes?.totalRecords || 0,
        dbStatus: dbRes,
        roadSummary: roadRes?.data || roadRes,
        serverInfo: srvRes?.server || null,
        selectedCsvFile: defaultFile,
        csvTableData: cachedDatasetState?.csvTableData || null,
      };
      cachedDatasetState = nextState;
      setArchives(nextState.archives);
      setRouteAnalytics(nextState.routeAnalytics);
      setTotalRecords(nextState.totalRecords);
      setDbStatus(nextState.dbStatus);
      setRoadSummary(nextState.roadSummary);
      setServerInfo(nextState.serverInfo);
      if (!selectedCsvFile && defaultFile) {
        setSelectedCsvFile(defaultFile);
      }
    } catch (err) {
      if (!cachedDatasetState) {
        setError(err.message || 'Failed to load dataset & system metadata.');
      }
    } finally {
      setLoading(false);
    }
  }, [selectedCsvFile]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!selectedCsvFile) return;
    loadCsvPreview(selectedCsvFile, csvPage, csvSearchQuery);
  }, [selectedCsvFile, csvPage, csvSearchQuery, loadCsvPreview]);

  const handleSelectCsvFile = (filename, shouldScroll = false) => {
    setSelectedCsvFile(filename);
    setCsvPage(1);
    setCsvSearchInput('');
    setCsvSearchQuery('');
    setJumpInput('');
    if (shouldScroll && explorerRef.current) {
      explorerRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setCsvPage(1);
    setCsvSearchQuery(csvSearchInput.trim());
  };

  const handleJumpSubmit = (e) => {
    e.preventDefault();
    const totalPages = csvTableData?.totalPages || 1;
    const parsed = parseInt(jumpInput, 10);
    if (!Number.isNaN(parsed)) {
      setCsvPage(Math.min(Math.max(1, parsed), totalPages));
      setJumpInput('');
    }
  };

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
            <HardDrive className="w-4 h-4 text-blue-600" />
            Historical CSV Dataset Files ({archives.length})
          </h2>
          <span className="text-xs text-slate-400">Select any CSV file to inspect rows (100 per page)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Filename</th>
                <th className="py-3 px-4">Size (MB)</th>
                <th className="py-3 px-4">Last Modified</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {archives.map((a) => {
                const isActive = selectedCsvFile === a.filename;
                return (
                  <tr
                    key={a.filename}
                    onClick={() => handleSelectCsvFile(a.filename, true)}
                    className={`cursor-pointer transition ${
                      isActive ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-blue-700">
                      {a.filename}
                    </td>
                    <td className="py-3 px-4 tabular-nums">{a.size_mb} MB</td>
                    <td className="py-3 px-4 text-slate-500">
                      {a.modified ? new Date(a.modified).toLocaleString() : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectCsvFile(a.filename, true);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                          isActive
                            ? 'bg-blue-600 text-white shadow-2xs'
                            : 'bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200'
                        }`}
                      >
                        <Table className="w-3.5 h-3.5" />
                        {isActive ? 'Viewing' : 'View Table'}
                      </button>
                    </td>
                  </tr>
                );
              })}
              {archives.length === 0 && !loading && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-400">
                    No CSV archives found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive CSV Table Explorer (100 rows per page) */}
      <div
        ref={explorerRef}
        className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs"
      >
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Table className="w-4 h-4 text-blue-600" />
              CSV Table Viewer
            </h2>
            {archives.length > 0 && (
              <select
                value={selectedCsvFile}
                onChange={(e) => handleSelectCsvFile(e.target.value, false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
              >
                {archives.map((a) => (
                  <option key={a.filename} value={a.filename}>
                    {a.filename} ({a.size_mb} MB)
                  </option>
                ))}
              </select>
            )}
            {csvTableData && (
              <span className="text-[11px] font-medium text-slate-500 bg-slate-100 border border-slate-200/80 px-2.5 py-1 rounded-full tabular-nums">
                {(csvTableData.totalRows || 0).toLocaleString()} {csvSearchQuery ? 'matching ' : ''}rows · {PAGE_SIZE}/page
              </span>
            )}
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={csvSearchInput}
                onChange={(e) => setCsvSearchInput(e.target.value)}
                placeholder="Filter rows & press Enter..."
                className="pl-8 pr-7 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 w-52 sm:w-64 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
              {csvSearchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setCsvSearchInput('');
                    setCsvSearchQuery('');
                    setCsvPage(1);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 cursor-pointer transition"
            >
              Filter
            </button>
          </form>
        </div>

        {csvError && (
          <div className="m-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {csvError}
          </div>
        )}

        {/* Paginated Data Table */}
        <div className="overflow-x-auto max-h-[540px] relative">
          {csvLoading && (
            <div className="absolute inset-0 bg-white/75 backdrop-blur-[1px] z-20 flex items-center justify-center">
              <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 shadow-sm text-xs font-semibold text-slate-700">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" />
                Loading rows...
              </div>
            </div>
          )}

          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-semibold sticky top-0 z-10 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 border-r border-slate-200 bg-slate-50 whitespace-nowrap w-16">
                  # Row
                </th>
                {(csvTableData?.headers || []).map((hdr, idx) => (
                  <th
                    key={`${hdr}-${idx}`}
                    className="py-2.5 px-3 border-r last:border-r-0 border-slate-200 bg-slate-50 whitespace-nowrap"
                  >
                    {hdr}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 font-mono text-[11px] tabular-nums">
              {(csvTableData?.rows || []).map((row) => (
                <tr key={row.rowNumber} className="hover:bg-blue-50/35 transition-colors">
                  <td className="py-2 px-3 border-r border-slate-100 text-slate-400 font-semibold bg-slate-50/40 whitespace-nowrap">
                    {row.rowNumber.toLocaleString()}
                  </td>
                  {(csvTableData?.headers || []).map((_, cIdx) => {
                    const cellVal = row.cells?.[cIdx] ?? '';
                    return (
                      <td
                        key={cIdx}
                        className="py-2 px-3 border-r last:border-r-0 border-slate-100 whitespace-nowrap max-w-[260px] truncate"
                        title={cellVal}
                      >
                        {cellVal !== '' ? cellVal : '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {(!csvTableData || csvTableData.rows?.length === 0) && !csvLoading && (
                <tr>
                  <td
                    colSpan={Math.max(2, (csvTableData?.headers?.length || 0) + 1)}
                    className="py-10 text-center font-sans text-xs text-slate-400"
                  >
                    {selectedCsvFile ? 'No rows match your filter.' : 'Select a CSV file above to inspect its rows.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar (100 rows per page, Previous / Next) */}
        {csvTableData && csvTableData.totalRows > 0 && (
          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="text-slate-600 tabular-nums">
              Showing{' '}
              <b className="text-slate-900">
                {(((csvTableData.page - 1) * PAGE_SIZE) + 1).toLocaleString()}
              </b>
              –
              <b className="text-slate-900">
                {(((csvTableData.page - 1) * PAGE_SIZE) + (csvTableData.rows?.length || 0)).toLocaleString()}
              </b>{' '}
              of <b className="text-slate-900">{csvTableData.totalRows.toLocaleString()}</b> rows
              <span className="text-slate-400 ml-2">
                (Page {csvTableData.page.toLocaleString()} of {csvTableData.totalPages.toLocaleString()})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={csvLoading || csvTableData.page <= 1}
                onClick={() => setCsvPage(1)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 font-medium cursor-pointer disabled:cursor-not-allowed transition"
              >
                First
              </button>
              <button
                type="button"
                disabled={csvLoading || csvTableData.page <= 1}
                onClick={() => setCsvPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 font-semibold cursor-pointer disabled:cursor-not-allowed transition"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>

              {/* Quick Page Numbers */}
              <div className="hidden md:flex items-center gap-1">
                {Array.from(
                  { length: Math.min(5, csvTableData.totalPages) },
                  (_, i) => {
                    const totalP = csvTableData.totalPages;
                    let startP = Math.max(1, csvTableData.page - 2);
                    if (startP + 4 > totalP) startP = Math.max(1, totalP - 4);
                    return startP + i;
                  }
                ).map((pNum) => (
                  <button
                    key={pNum}
                    type="button"
                    disabled={csvLoading}
                    onClick={() => setCsvPage(pNum)}
                    className={`min-w-[32px] px-2 py-1.5 rounded-lg text-xs font-semibold tabular-nums cursor-pointer transition ${
                      pNum === csvTableData.page
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {pNum}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={csvLoading || csvTableData.page >= csvTableData.totalPages}
                onClick={() => setCsvPage((p) => Math.min(csvTableData.totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-semibold cursor-pointer disabled:cursor-not-allowed transition shadow-2xs"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              {csvTableData.totalPages > 5 && (
                <form onSubmit={handleJumpSubmit} className="inline-flex items-center gap-1 ml-1">
                  <input
                    type="number"
                    min={1}
                    max={csvTableData.totalPages}
                    value={jumpInput}
                    onChange={(e) => setJumpInput(e.target.value)}
                    placeholder="Page #"
                    className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 tabular-nums focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
                  >
                    Go
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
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

