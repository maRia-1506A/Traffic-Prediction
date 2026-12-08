import { predictJourneyTraffic } from './utils/journeyPredictor.js';
import { NODE_COORDINATES, OFFICIAL_ROUTES, ALL_ROUTES, DHAKA_BYPASS_WAYPOINTS } from './utils/dhakaRoutesData.js';
import { auth } from './firebase.js';

// API Service for Dhaka Traffic Prediction System
// High-resilience client with automatic live backend detection and offline fallback

// In production, when running on Render or custom domain, Express serves /api directly.
// On localhost, Express also serves /api directly on port 5000 (and Vite proxies /api in dev).
export const API_BASE = (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
  ? '/api'
  : (import.meta.env.VITE_API_URL || 'https://traffic-prediction-q1yl.onrender.com/api');

// Maximum time to wait for backend before falling back to local dataset (allows Render cloud cold-start)
export const FETCH_TIMEOUT_MS = 20000; // Increased to 20s to survive Render cold-start wake-up

export async function fetchWithTimeout(url, options = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: options.signal || controller.signal,
    });
  } finally {
    clearTimeout(id);
  }
}

export async function getDeveloperToken(explicitToken = null, forceRefresh = false) {
  if (explicitToken) return explicitToken;
  if (auth?.currentUser) {
    return await auth.currentUser.getIdToken(forceRefresh);
  }
  return null;
}

async function wakeBackendBestEffort() {
  try {
    await fetchWithTimeout(`${API_BASE}/health`, { method: 'GET', cache: 'no-store' }, 8000);
  } catch {
    // best-effort wake-up for Render cold-start or transient reset
  }
}

/**
 * Authorized fetch helper for Developer Portal endpoints.
 * Attaches Firebase ID Token Bearer header, automatically wakes/retries on Render
 * cold-starts or transient network glitches (up to 3 attempts), and fails closed on 401/403.
 */
export async function fetchAuthorizedJson(
  url,
  options = {},
  timeoutMs = FETCH_TIMEOUT_MS,
  explicitToken = null
) {
  let token = await getDeveloperToken(explicitToken, false);
  if (!token) {
    throw new Error('Authentication required. Please sign in to the Developer Portal.');
  }

  const maxAttempts = 3;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await fetchWithTimeout(
        url,
        {
          ...options,
          headers: {
            ...options.headers,
            Authorization: `Bearer ${token}`,
          },
        },
        timeoutMs
      );

      if (res.status === 401 || res.status === 403) {
        // Retry once with a force-refreshed Firebase token in case a session token just rotated
        if (attempt === 0 && !explicitToken && auth?.currentUser) {
          try {
            const refreshed = await getDeveloperToken(null, true);
            if (refreshed && refreshed !== token) {
              token = refreshed;
              continue;
            }
          } catch {
            // fall through to throwing auth error
          }
        }
        let msg = res.status === 401 ? 'Unauthorized' : 'Forbidden: Developer access required';
        try {
          const errBody = await res.json();
          if (errBody?.error) msg = errBody.error;
        } catch {
          // ignore parse error
        }
        const authErr = new Error(msg);
        authErr.status = res.status;
        throw authErr;
      }

      if (res.ok) {
        return await res.json();
      }

      if (attempt < maxAttempts - 1 && (res.status === 502 || res.status === 503 || res.status === 504)) {
        await wakeBackendBestEffort();
        await new Promise((r) => setTimeout(r, (attempt + 1) * 1500));
        continue;
      }

      const text = await res.text().catch(() => '');
      const httpErr = new Error(text || `Request failed (${res.status})`);
      httpErr.status = res.status;
      throw httpErr;
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        throw err;
      }
      if (attempt < maxAttempts - 1) {
        await wakeBackendBestEffort();
        await new Promise((r) => setTimeout(r, (attempt + 1) * 1500));
        if (!explicitToken && auth?.currentUser) {
          try {
            token = (await getDeveloperToken(null, false)) || token;
          } catch {
            // keep existing token
          }
        }
      } else {
        const rawMsg = String(err?.message || '');
        const isTransient = !err?.status && (/failed to fetch|networkerror|load failed|abort/i.test(rawMsg) || err?.name === 'AbortError');
        const friendly = new Error(
          isTransient
            ? 'Server connection temporarily interrupted or waking up. Retrying automatically.'
            : rawMsg || 'Request failed'
        );
        friendly.isNetworkError = isTransient;
        friendly.status = err?.status;
        throw friendly;
      }
    }
  }
  return null;
}

export async function verifyDeveloperAccess(explicitToken = null) {
  const json = await fetchAuthorizedJson(
    `${API_BASE}/dev/verify`,
    { method: 'GET', cache: 'no-store' },
    FETCH_TIMEOUT_MS,
    explicitToken
  );
  return json;
}

// Resilient GET/POST helper that retries once after a short delay on Render cold-start 503/network error
export async function fetchJsonWithRetry(url, options = {}, timeoutMs = FETCH_TIMEOUT_MS, retryDelayMs = 3000) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchWithTimeout(url, options, timeoutMs);
      if (res.ok) {
        return await res.json();
      }
      // Retry transient 502/503/504 wake-up status codes
      if (attempt === 0 && (res.status === 502 || res.status === 503 || res.status === 504)) {
        await new Promise(r => setTimeout(r, retryDelayMs));
        continue;
      }
      return null;
    } catch (err) {
      if (attempt === 0) {
        await new Promise(r => setTimeout(r, retryDelayMs));
      } else {
        throw err;
      }
    }
  }
  return null;
}

// ── Render Keep-Alive: Warm up the backend as soon as the app loads ─────────────
// Sends a lightweight GET to /api/health on first page load so Render wakes up
// before the user clicks any button. Silent — no errors shown to the user.
let _backendWarmedUp = false;
export function warmUpBackend() {
  if (_backendWarmedUp) return;
  _backendWarmedUp = true;
  if (typeof window !== 'undefined' && !window.location.hostname.startsWith('localhost')) {
    fetch(`${API_BASE}/health`, { method: 'GET', cache: 'no-store' })
      .then(r => { if (r.ok) console.log('[API] Backend warmed up ✓'); })
      .catch(() => {}); // silent — backend might still be waking
  }
}

// Helper to generate full route telemetry client-side when backend is offline
function generateFallbackRoutes() {
  const sourceRoutes = (ALL_ROUTES && ALL_ROUTES.length) ? ALL_ROUTES : OFFICIAL_ROUTES;
  return sourceRoutes.map((item, idx) => {
    const nodeNames = item.route_path.split('->').map(s => s.trim()).filter(Boolean);
    const waypoints = nodeNames.map(name => ({
      name,
      coords: NODE_COORDINATES[name] || item.origin_coords || [23.8103, 90.4125]
    }));

    const length = item.road_length_km || 8.0;
    const baseSpeed = Math.round(18 + ((idx * 7) % 24));
    const travelTime = Math.max(5, Math.round((length / baseSpeed) * 60));
    const freeFlow = Math.max(3, Math.round(item.free_flow_time_min || (length / 38) * 60));
    const delay = Math.max(0, travelTime - freeFlow);

    let trafficLevel = 'NORMAL';
    if (delay >= 12) trafficLevel = 'HEAVY';
    else if (delay >= 5) trafficLevel = 'MODERATE';

    return {
      ...item,
      waypoints,
      traffic_speed_kmh: baseSpeed,
      travel_time_min: travelTime,
      free_flow_time_min: freeFlow,
      traffic_delay_min: delay,
      congestion_ratio: Number((travelTime / Math.max(freeFlow, 1)).toFixed(2)),
      traffic_level: trafficLevel,
      num_lanes: 4,
      weather: 'Clear',
      temperature_c: 28,
      rainfall_mm: 0
    };
  });
}

export async function fetchStats() {
  const json = await fetchAuthorizedJson(`${API_BASE}/stats`);
  if (json && json.success) return json;
  throw new Error('Failed to load protected stats.');
}

export async function fetchRoutes(params = {}) {
  try {
    const query = new URLSearchParams();
    if (params.level && params.level !== 'ALL') query.set('level', params.level);
    if (params.search) query.set('search', params.search);

    const json = await fetchJsonWithRetry(`${API_BASE}/routes?${query.toString()}`);
    if (json && json.success) return json;
  } catch (err) {
    console.warn('[API] /api/routes unavailable, utilizing client fallback:', err.message);
  }

  let routes = generateFallbackRoutes();
  if (params.level && params.level !== 'ALL') {
    routes = routes.filter(r => r.traffic_level.toUpperCase() === params.level.toUpperCase());
  }
  if (params.search) {
    const q = params.search.toLowerCase();
    routes = routes.filter(r =>
      r.route_code.toLowerCase().includes(q) ||
      r.route_id.toLowerCase().includes(q) ||
      r.origin_name.toLowerCase().includes(q) ||
      r.dest_name.toLowerCase().includes(q)
    );
  }

  return {
    success: true,
    count: routes.length,
    total: OFFICIAL_ROUTES.length,
    data: routes,
    isOffline: true
  };
}

export async function fetchRouteDetails(routeCode) {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/routes/${routeCode}`);
    if (res.ok) {
      const json = await res.json();
      if (json && json.success) return json;
    }
  } catch (err) {
    console.warn(`[API] /api/routes/${routeCode} unavailable, searching fallback:`, err.message);
  }

  const routes = generateFallbackRoutes();
  const match = routes.find(r => r.route_code.toUpperCase() === String(routeCode).toUpperCase());
  return {
    success: Boolean(match),
    data: match || null,
    isOffline: true
  };
}

export async function fetchWaypoints() {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/waypoints`);
    if (res.ok) {
      const json = await res.json();
      if (json && json.success) return json;
    }
  } catch (err) {
    console.warn('[API] /api/waypoints unavailable, utilizing client fallback:', err.message);
  }

  const nodes = Object.entries(NODE_COORDINATES).map(([name, coords]) => ({
    name,
    lat: coords[0],
    lon: coords[1]
  }));

  return {
    success: true,
    count: nodes.length,
    waypoints: nodes,
    bypasses: DHAKA_BYPASS_WAYPOINTS,
    isOffline: true
  };
}

export async function fetchCorridorsOverlay() {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/corridors/osm-overlay`);
    if (res.ok) {
      const json = await res.json();
      if (json && json.success) return json;
    }
  } catch (err) {
    console.warn('[API] /api/corridors/osm-overlay unavailable:', err.message);
  }
  return { success: false, corridors: [], isOffline: true };
}

export async function fetchTrafficInsights() {
  const json = await fetchAuthorizedJson(`${API_BASE}/insights?_t=${Date.now()}`, {
    cache: 'no-store',
    headers: { 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' }
  }, 20000);
  if (json && json.success && json.data) {
    return {
      success: true,
      isInsightsSummary: true,
      total: json.total || json.data.total || 0,
      data: json.data,
      isOffline: false,
    };
  }
  throw new Error('Failed to load Traffic Insights telemetry.');
}

export async function fetchHistory(params = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);
  if (params.all) query.set('all', 'true');
  if (params.compact) query.set('compact', 'true');
  if (params.level && params.level !== 'ALL') query.set('level', params.level);
  if (params.search) query.set('search', params.search);
  query.set('_t', Date.now());

  const json = await fetchAuthorizedJson(`${API_BASE}/history?${query.toString()}`, {
    cache: 'no-store',
    headers: { 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' }
  }, 20000);
  if (json && json.success) return json;
  throw new Error('Failed to load historical traffic logs.');
}

export async function evaluateBypassAdvisor(payload) {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/advisor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) return res.json();
  } catch (err) {
    console.warn('[API] /api/advisor fallback:', err.message);
  }
  return { success: false, error: 'Advisor service unavailable' };
}

export async function simulateTrafficPrediction(payload) {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) return res.json();
  } catch (err) {
    console.warn('[API] /api/predict fallback:', err.message);
  }
  return { success: false, error: 'Prediction simulation unavailable' };
}

export async function fetchRoadSummary() {
  return await fetchAuthorizedJson(`${API_BASE}/roads/summary`);
}

export async function fetchLiveWeather() {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/weather`);
    if (res.ok) {
      const json = await res.json();
      if (json && json.success) return json.data;
    }
  } catch (err) {
    console.warn('[API] Weather API fetch failed:', err.message);
  }
  return {
    city: 'Dhaka',
    condition: 'Haze',
    temperature_c: 25.0,
    humidity_pct: 78,
    visibility_km: 6.0,
    surface_condition: 'Dry',
    source: 'Fallback'
  };
}

export async function fetchEngineStatus() {
  const json = await fetchAuthorizedJson(`${API_BASE}/engine-status`);
  if (json && json.success) return json.data;
  throw new Error('Failed to load engine status.');
}

export async function predictJourneyApi(payload) {
  // Try backend up to 2 times (once immediately, once after 5s delay for Render cold-start)
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchWithTimeout(`${API_BASE}/predict-journey`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }, attempt === 0 ? 20000 : 25000); // 20s first try, 25s on retry
      if (res.ok) {
        const json = await res.json();
        if (json && json.success) {
          return json.data;
        }
      }
    } catch (err) {
      if (attempt === 0) {
        console.warn('[API] /api/predict-journey cold-start delay, retrying in 5s...', err.message);
        await new Promise(r => setTimeout(r, 5000)); // Wait for Render to wake up
      } else {
        console.warn('[API] /api/predict-journey unavailable after retry, utilizing client-side prediction engine:', err.message);
      }
    }
  }

  // Fallback to local client-side prediction engine
  return predictJourneyTraffic(payload);
}

export async function fetchBusesBetween(from, to) {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/buses?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
    if (res.ok) {
      const json = await res.json();
      if (json && json.success) return json;
    }
  } catch (err) {
    console.warn('[API] /api/buses fetch error:', err.message);
  }
  return null;
}

export async function measureExactRoadRoute(origin, destination) {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/measure-route`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ origin, destination })
    });
    if (res.ok) {
      const json = await res.json();
      if (json && json.success && json.data) {
        return json.data;
      }
    }
  } catch (err) {
    console.warn('[API] /api/measure-route unavailable, trying OSRM fallback:', err.message);
  }

  // Fallback: public OSRM driving engine
  try {
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${origin[1]},${origin[0]};${destination[1]},${destination[0]}?overview=full&geometries=geojson`;
    const res = await fetch(osrmUrl);
    if (res.ok) {
      const data = await res.json();
      if (data && data.routes && data.routes[0]) {
        const r = data.routes[0];
        const coords = r.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
        const distKm = Number((r.distance / 1000).toFixed(2));
        const estTime = Math.max(2, Math.round(r.duration / 60));
        return {
          road_distance_km: distKm,
          direct_distance_km: Number(calcHaversineKm(origin, destination).toFixed(2)),
          coordinates: coords,
          est_travel_time_min: estTime,
          city_speed_kmh: 22.0,
          roads: []
        };
      }
    }
  } catch (e) {
    // fallback to mathematical winding
  }

  const direct = calcHaversineKm(origin, destination);
  const roadEst = Number((direct * 1.32).toFixed(2));
  return {
    road_distance_km: roadEst,
    direct_distance_km: Number(direct.toFixed(2)),
    coordinates: [origin, destination],
    est_travel_time_min: Math.max(2, Math.round((roadEst / 22) * 60)),
    city_speed_kmh: 22.0,
    roads: []
  };
}

function calcHaversineKm(c1, c2) {
  const R = 6371;
  const dLat = (c2[0] - c1[0]) * Math.PI / 180;
  const dLon = (c2[1] - c1[1]) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(c1[0] * Math.PI / 180) * Math.cos(c2[0] * Math.PI / 180) *
            Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function fetchRlStatus() {
  const json = await fetchAuthorizedJson(`${API_BASE}/rl/status`);
  if (json && json.success && json.data) return json.data;
  throw new Error('Failed to load RL Engine status.');
}

export async function evaluateRlNow(currentPrediction = null, limit = 5) {
  const json = await fetchAuthorizedJson(`${API_BASE}/rl/evaluate-now`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPrediction, prediction: currentPrediction, limit, force: true })
  });
  if (json && json.success) return json.data;
  throw new Error('Failed to trigger RL evaluation.');
}

export const triggerRlImmediateEvaluation = evaluateRlNow;

export async function run10HourSimulationApi(params = {}) {
  const json = await fetchAuthorizedJson(`${API_BASE}/rl/simulate-10h`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  }, 60000);
  if (json && json.success) return json.data;
  throw new Error('Failed to run 10-hour RL simulation.');
}

export async function trainRlRealLife(episodes = 1000) {
  const json = await fetchAuthorizedJson(`${API_BASE}/rl/train-real-life`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ episodes })
  }, 60000);
  if (json && json.success) return json.data;
  throw new Error('Failed to run RL training.');
}

// ── Protected Developer Portal Data Endpoints ────────────────────────────────
export async function fetchArchives() {
  return await fetchAuthorizedJson(`${API_BASE}/archives`);
}

export async function fetchCsvTablePage({ file, page = 1, limit = 100, search = '' } = {}) {
  const qs = new URLSearchParams();
  if (file) qs.set('file', file);
  qs.set('page', String(page));
  qs.set('limit', String(limit));
  if (search && search.trim()) qs.set('search', search.trim());
  return await fetchAuthorizedJson(`${API_BASE}/dev/csv-preview?${qs.toString()}`);
}

export async function fetchRouteAnalytics() {
  return await fetchAuthorizedJson(`${API_BASE}/analytics/routes`);
}

export async function fetchDatabaseStatus() {
  const json = await fetchAuthorizedJson(`${API_BASE}/database/status`);
  return json?.data || json;
}

export async function fetchServerInfo() {
  return await fetchAuthorizedJson(`${API_BASE}/server-info`);
}

export async function fetchPredictionLogs(limit = 50) {
  return await fetchAuthorizedJson(`${API_BASE}/dev/prediction-logs?limit=${limit}`);
}

export async function fetchModelEvaluation() {
  const json = await fetchAuthorizedJson(`${API_BASE}/dev/model-evaluation`);
  return json?.data || json;
}
