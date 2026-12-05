# Software Requirements Specification (SRS)
## TrafficPulse — Dhaka Traffic Prediction & Congestion Bypass System

**Version:** 2.0 (Production Release)  
**Date:** November 2026  
**Authors:**
* **Zannatul Farzana Maria** ([@maRia-1506A](https://github.com/maRia-1506A))
* **K. M. Fathum Mubin** ([@mubin25s](https://github.com/mubin25s))
* **Rakib Rohan** ([@Rakib255004](https://github.com/Rakib255004))

**Live Deployments:**
* **Web Application (Frontend):** [https://trafficpulse-dhaka.web.app](https://trafficpulse-dhaka.web.app) (Mirror: `trafficpulse-dhaka.firebaseapp.com`)
* **API Server (Backend):** [https://traffic-prediction-q1yl.onrender.com](https://traffic-prediction-q1yl.onrender.com)
* **Source Repository:** [https://github.com/maRia-1506A/Traffic-Prediction](https://github.com/maRia-1506A/Traffic-Prediction)

---

## 1. Introduction

### 1.1 Purpose
The purpose of **TrafficPulse** is to provide an intelligent transportation system (ITS) and predictive traffic analytics web application tailored for Greater Dhaka. The system analyzes **48,144+ historical traffic observations** alongside real-time road telemetry, meteorological conditions, corridor topology, and an autonomous Reinforcement Learning (RL) feedback loop. Based on origin, destination, day of week, time of day, and weather, the system forecasts travel time, expected speed, congestion level (`Low`, `Medium`, `High` / `Normal`, `Moderate`, `Heavy`, `Severe`), recommends congestion-bypass routes, and visualizes road conditions and Dhaka bus transit options on an interactive OpenStreetMap interface.

### 1.2 Problem Statement
Severe traffic congestion is one of the most critical daily challenges in Greater Dhaka. Traffic conditions fluctuate heavily based on corridor bottlenecks, rush-hour windows, weekday vs. weekend schedules (Friday/Saturday in Bangladesh), special events, and rainfall. Existing consumer navigation apps primarily display current live conditions or shortest-distance paths, offering limited support for:
* Pre-trip forecasting of future dates and times using Dhaka-specific historical congestion curves.
* Automated bypass recommendations across Dhaka flyovers, perimeter roads, and MRT Line 6 metro integration.
* Self-calibrating prediction accuracy via continuous real-world verification.
* Unified lookup of DTCA-verified local Dhaka bus routes alongside road congestion telemetry.

### 1.3 Proposed Solution
TrafficPulse implements a full-stack, cloud-deployed predictive platform combining:
1. **Multi-Source Data Ingestion (`data_collection/` & `data/`):** Automated Python and Node.js pipelines collecting traffic telemetry from Google Maps Routes API v2, OSRM Live Road API, OpenWeatherMap, Open-Meteo, and OpenStreetMap (`dhaka_roads.geojson`), stored in `data/traffic_data.csv` (48,144+ records) and PostgreSQL (Supabase).
2. **Predictive Modeling & A\* Graph Routing (`server/trafficService.js`):** Evaluates 98 corridors (50 official monitored corridors `R01–R50` plus extended corridors up to `R98`) across 128+ Dhaka junctions using historical speed distributions, temporal rush-hour factors, weather penalties, and an A\* road-graph router.
3. **Autonomous Contextual Q-Learning RL Engine (`server/rlEngine.js`):** Anchors journey predictions to future timestamps, polls live OSRM / Google Maps ground truth once the scheduled time arrives, rewards or penalizes errors (`+1.0` to `-1.0`), and continuously calibrates corridor `speed_multiplier` and `delay_multiplier` weights in PostgreSQL.
4. **Interactive React 19 Web Application (`frontend/`):** A responsive single-page application (SPA) featuring Journey Route Prediction, an Interactive Explore Map with curved OSM geometries and bottleneck radar rings, Traffic Insights Analytics, an RL Engine Telemetry Dashboard, and a DTCA-verified Dhaka Bus Route Directory.

---

## 2. Objectives
The core objectives of the system are:
* Collect, clean, and maintain a structured Greater Dhaka traffic dataset (`48,144+` observations across 98 corridors and 128+ nodes).
* Predict corridor and point-to-point journey travel time, speed (`km/h`), delay (`min`), and congestion category (`Low` / `Medium` / `High`).
* Recommend optimal bypass corridors and multimodal options (MRT Line 6, Bus, CNG, Rickshaw) during peak congestion.
* Continuously self-improve prediction accuracy using an Autonomous Time-Anchored Reinforcement Learning (Q-Learning) worker backed by Supabase PostgreSQL and live OSRM ground truth.
* Provide an interactive Leaflet + OpenStreetMap visualization with color-coded road flows, bottleneck radar rings, and an A-to-B distance/duration measurement tool.
* Integrate a searchable directory of 41+ authentic Dhaka bus operators and stoppages.
* Ensure high resilience with automatic client-side fallback datasets when offline or during cloud cold-starts.

---

## 3. Scope of the System

### 3.1 In Scope
* **Greater Dhaka Coverage:** 128+ major junctions/nodes and 98 road corridors (`R01–R50` official monitored routes and extended routes up to `R98`).
* **Journey Prediction & Bypass Advisor:** Date/time-aware predictions, travel time & delay estimation, and alternative flyover/bypass recommendations.
* **Interactive OSM Map (`Explore Map`):** Curved OpenStreetMap road overlays, speed filters, bottleneck radar rings, and point-to-point route measurement.
* **Historical Analytics (`Traffic Insights`):** 24-hour diurnal congestion curve, traffic level distribution, peak rush triage, and route-level record breakdowns.
* **Reinforcement Learning Dashboard (`RL Engine`):** Live monitoring of evaluated episodes, success/failure ratio, mean absolute error, error tiers, and learned Q-weights per corridor/hour.
* **Dhaka Bus Directory (`Bus Routes`):** Searchable directory of 41+ local bus routes with stoppage sequences, fares, and origin–destination matching.
* **Cloud Deployment:** Production React SPA on Firebase Hosting and Express REST API on Render Cloud connected to Supabase PostgreSQL.

### 3.2 Out of Scope
* Turn-by-turn voice-guided GPS navigation while driving.
* Full street-by-street coverage of minor residential alleys outside the mapped Dhaka OSM road graph.
* Guaranteed 100% real-time incident detection for unannounced roadblocks or sudden VIP movement without external API or sensor feeds.
* Native iOS/Android mobile binaries (the platform is delivered as a mobile-responsive web application).

---

## 4. Target Users

| User Role | Description | Key Interactions |
| :--- | :--- | :--- |
| **Daily Commuters / General Users** | Citizens planning trips across Greater Dhaka. | Predict journey congestion and travel time, view bypass routes, inspect live map corridors, and search local bus routes. |
| **Transport Researchers & Analysts** | Academic evaluators, urban planners, and data analysts. | Explore the 48,144+ observation dataset in Traffic Insights, inspect diurnal curves, and evaluate RL Q-learning convergence. |
| **System Administrators / Developers** | Project maintainers managing APIs, datasets, and cloud infrastructure. | Configure API keys (`.env`), run Python/Node data collectors, trigger RL training simulations, and manage Supabase/Render/Firebase deployments. |

---

## 5. System Overview & Data Flow

```
External Sources (Google Maps Routes API v2, OSRM Live Road API, OpenWeatherMap, OSM Overpass)
                                          │
                                          ▼
               Data Collection & Storage (Python / Node.js Collector)
             [data/traffic_data.csv (48,144+ rows) + Supabase PostgreSQL]
                                          │
                                          ▼
        Prediction, Routing & RL Core (Node.js Express Server - server/)
        ├── trafficService.js (Historical Analytics, Delay Model, A* Bypass)
        ├── rlEngine.js       (Time-Anchored Q-Learning & OSRM Verification)
        ├── osmRouter.js      (OpenStreetMap Curved Geometry Extractor)
        └── busService.js     (41+ Dhaka Bus Operators & Stoppage Matcher)
                                          │
                                          ▼
                   REST API Layer (/api/* with CORS & Compression)
                                          │
                                          ▼
             React 19 + Vite SPA (Firebase Hosting - trafficpulse-dhaka.web.app)
         [Predictor | Explore Map | Traffic Insights | RL Engine | Bus Directory]
```

---

## 6. Functional Requirements

* **FR-01: Journey Traffic Prediction (`/api/predict-journey`, `/api/predict`)**  
  Users select origin, destination, date, time, and weather condition. The system returns predicted travel time (minutes), free-flow baseline, delay, speed (`km/h`), congestion level (`Low`/`Medium`/`High`), and multimodal suggestions.
* **FR-02: Congestion Bypass Advisor (`/api/advisor`)**  
  Evaluates primary corridors against alternative flyovers and bypass corridors, ranking options by estimated time saved and congestion ratio.
* **FR-03: Interactive OSM Map & Telemetry (`/api/routes`, `/api/waypoints`, `/api/corridors/osm-overlay`)**  
  Displays 98 corridors with color-coded congestion (`Green` = Low/Normal, `Yellow/Amber` = Moderate, `Red` = Heavy/Severe), pulsing bottleneck radar rings, and velocity triage filters.
* **FR-04: Road-Snapped Distance & Time Measurement (`/api/measure-route`, `/api/route-geometry`)**  
  Allows clicking any two points on the map to compute exact road-snapped distance and driving duration using OSRM with OSM A\* fallback.
* **FR-05: Historical Traffic Insights (`/api/history`, `/api/stats`, `/api/insights`, `/api/analytics/routes`)**  
  Serves paginated or full historical records (48,144+ rows) and aggregated statistics: total records, average speed, peak congestion hour, traffic level distribution, and 24-hour congestion curves.
* **FR-06: Autonomous Reinforcement Learning & Verification (`/api/rl/status`, `/api/rl/evaluate-now`, `/api/rl/simulate-10h`, `/api/rl/train-real-life`)**  
  Automatically logs predictions with `PENDING` status and target `eval_due_time`. The background worker polls OSRM/Google Maps at the target time, computes percentage error and reward (`+1.0` to `-1.0`), updates Q-values and corridor multipliers in Supabase, and displays live metrics on the RL Engine page.
* **FR-07: Dhaka Bus Route Directory (`/api/buses`, `/api/buses/stops`, `/api/buses/:id`)**  
  Provides searchable access to 41+ Dhaka bus operators, stoppage lists, fares (`BDT`), and direct/transfer route matching between stops.
* **FR-08: Live Weather & System Health (`/api/weather`, `/api/health`, `/api/database/status`, `/api/engine-status`)**  
  Fetches live Dhaka weather telemetry from OpenWeatherMap and reports backend, Supabase PostgreSQL, and routing engine health.
* **FR-09: Resilient Offline Fallback (`frontend/src/api.js`)**  
  If the cloud backend is unreachable or cold-starting beyond timeout (`15s` standard / `30s` history), the frontend seamlessly switches to representative client-side datasets and predictors so the UI remains usable without crashing.

---

## 7. Non-Functional Requirements

* **NFR-01: Performance & Caching:** Backend responses above 1 KB are gzip/brotli compressed (`compression` middleware), and dashboard/insight tabs utilize in-memory caching with background auto-sync (`20s` interval).
* **NFR-02: Availability & Fault Tolerance:** Database initialization (`server/db.js`) and API clients (`frontend/src/api.js`) degrade gracefully—operating in local CSV mode if Supabase credentials are absent and representative client mode if the API server is offline.
* **NFR-03: Usability:** Clean, responsive Tailwind CSS v4 interface with clear color-coding, interactive map controls, and zero-setup browser access.
* **NFR-04: Maintainability & Modularity:** Clear separation between `frontend/` (UI & client utilities), `server/` (REST API, RL engine, routing, DB), `data/` (CSV/GeoJSON/JSON datasets), and `data_collection/` (Python scrapers).
* **NFR-05: Security & Privacy:** API keys and database credentials (`GOOGLE_MAPS_API_KEYS`, `OPENWEATHERMAP_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`) are isolated in `.env` (excluded via `.gitignore`), and Express enforces CORS origin policies.
* **NFR-06: Scalability:** Multi-key API pooling/rotation for Google Maps, cloud-hosted PostgreSQL (Supabase), and containerized Node.js hosting on Render allow horizontal data growth.

---

## 8. Data & Database Requirements

### 8.1 Historical Traffic Dataset (`data/traffic_data.csv`)
Contains **48,144+ observations** with rich spatio-temporal and environmental features:

| Attribute Group | Key Fields | Description |
| :--- | :--- | :--- |
| **Temporal** | `timestamp`, `day_of_week`, `hour`, `minute`, `is_weekend`, `is_rush_hour` | Observation date/time and Bangladesh weekend/rush-hour indicators. |
| **Spatial & Road** | `road_route_id`, `osm_id`, `latitude`, `longitude`, `dest_latitude`, `dest_longitude`, `road_type`, `road_length_km`, `num_lanes`, `is_oneway` | Corridor identifier (`R01–R98`), OSM way ID, coordinates, and physical road geometry. |
| **Traffic Telemetry** | `traffic_speed_kmh`, `travel_time_min`, `free_flow_time_min`, `traffic_delay_min`, `congestion_ratio`, `traffic_volume_veh_hr`, `occupancy_rate_pct` | Observed speed, travel time, delay, congestion index, and flow density. |
| **Lag & Historical Context** | `prev_traffic_5min`, `prev_traffic_15min`, `prev_traffic_30min`, `prev_speed_5min`, `upstream_speed_kmh`, `downstream_speed_kmh`, `speed_same_time_yesterday_kmh`, `speed_same_time_last_week_kmh` | Short-term temporal lags, spatial neighbor speeds, and historical baselines. |
| **Environment & Incidents** | `weather`, `temperature_c`, `rainfall_mm`, `visibility_km`, `surface_condition`, `accident_incident`, `road_construction`, `special_event` | Weather telemetry and road disruption flags. |
| **Targets** | `traffic_level`, `target_traffic_level`, `target_speed_kmh` | Classification (`NORMAL`/`MODERATE`/`HEAVY`/`SEVERE` or `Low`/`Medium`/`High`) and target speed. |

### 8.2 PostgreSQL Schema (Supabase — `trafficpulse-dhaka`)
* `traffic_snapshots`: Persisted telemetry snapshots.
* `rl_prediction_evaluations`: Time-anchored predictions (`PENDING`, `SUCCESS`, `FAIL`, `SKIPPED`), predicted vs. actual times, `error_pct`, and `reward`.
* `rl_policy_weights`: Learned Q-values (`q_value`), `speed_multiplier`, `delay_multiplier`, and episode counts keyed by `(corridor_key, hour_bucket, day_type)`.
* `bus_stops`, `bus_routes`, `bus_route_stops`: Relational transit directory seeded from `data/bus/`.

---

## 9. System Architecture & Deployment

```
  [ End User Browser ]
           │ HTTPS
           ▼
  [ Firebase Hosting CDN ]  ──(trafficpulse-dhaka.web.app)──  Static React 19 / Vite 8 Bundle
           │
           │ HTTPS REST (/api/* via VITE_API_URL)
           ▼
  [ Render Cloud Container ] ──(traffic-prediction-q1yl.onrender.com)── Node.js + Express 5
           │
           ├──► [ Supabase PostgreSQL (ap-south-1) ]  (RL Episodes, Q-Weights, Snapshots)
           ├──► [ Local Datasets (data/*.csv, geojson) ] (48,144+ Observations, 41+ Bus Routes)
           └──► [ External APIs ] (OSRM Live Road API, Google Maps Routes API v2, OpenWeatherMap)
```

---

## 10. Technology Stack

| Layer | Technology / Service |
| :--- | :--- |
| **Frontend Framework** | React 19 (`react`, `react-dom`), Vite 8, Tailwind CSS v4, Lucide React |
| **Map & Visualization** | Leaflet 1.9.4, OpenStreetMap tiles, OSRM geometries, custom SVG/CSS charts |
| **Backend Runtime** | Node.js (ESM), Express 5 (`express`, `cors`, `compression`, `dotenv`) |
| **Database** | Supabase PostgreSQL (`@supabase/supabase-js`) + CSV/GeoJSON/JSON local store |
| **Data Collection & ML/RL** | Python (`collect_data.py`, `fetch_roads.py`, `route_advisor.py`) & Node.js RL Q-Learning (`rlEngine.js`) |
| **External APIs** | Google Maps Routes API v2, OSRM (`router.project-osrm.org`), OpenWeatherMap |
| **Hosting & DevOps** | Google Firebase Hosting (Frontend), Render Cloud (Backend), Git & GitHub |

---

## 11. Project Structure

```text
Traffic-Prediction/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── TrafficJourneyPredictor.jsx
│   │   │   ├── ExploreMap.jsx
│   │   │   ├── TrafficInsights.jsx
│   │   │   ├── ReinforcementPage.jsx
│   │   │   ├── DhakaBusDirectory.jsx
│   │   │   ├── JourneyRouteMap.jsx
│   │   │   ├── OSMTransitMap.jsx
│   │   │   ├── Navbar.jsx
│   │   │   └── AboutPage.jsx
│   │   ├── utils/
│   │   │   ├── dhakaRoutesData.js
│   │   │   └── journeyPredictor.js
│   │   ├── api.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.production
│   └── vite.config.js
├── server/
│   ├── index.js
│   ├── trafficService.js
│   ├── rlEngine.js
│   ├── busService.js
│   ├── routesConfig.js
│   ├── osmRouter.js
│   ├── apiClients.js
│   ├── db.js
│   └── seedDatabase.js
├── data/
│   ├── traffic_data.csv
│   ├── traffic_prediction_routes.csv
│   ├── dhaka_roads.geojson
│   └── bus/
├── data_collection/
│   ├── collect_data.py
│   ├── fetch_roads.py
│   ├── route_advisor.py
│   └── restore_data.py
├── firebase.json
├── render.yaml
├── package.json
└── README.md
```

---

## 12. Limitations & Future Enhancements

### 12.1 Current Limitations
* **Render Free-Tier Cold Starts:** After 15 minutes of inactivity, the Render backend spins down and takes ~20–30 seconds to wake on the first request.
* **External API Quotas:** Live ground-truth polling depends on Google Maps API quota and public OSRM server availability (mitigated by multi-key rotation and historical fallback).
* **Coverage Boundaries:** Predictions are calibrated primarily for the 98 mapped Greater Dhaka corridors and 128+ major junctions.

### 12.2 Future Enhancements
* Dedicated native mobile apps (Android/iOS) with push alerts for sudden corridor gridlock.
* Crowdsourced real-time incident reporting with image/GPS verification.
* Deep-learning spatio-temporal forecasting (LSTM / Graph Neural Networks) trained on the expanding 48,144+ dataset.
* Live Dhaka Metro (MRT) and BRTC bus GPS feed integration.
