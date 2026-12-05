-- =============================================================================
-- Supabase PostgreSQL Row-Level Security (RLS) Policies for TrafficPulse Dhaka
-- Run this SQL in Supabase Dashboard -> SQL Editor to lock down internal tables.
-- The Node.js backend should authenticate with SUPABASE_SERVICE_ROLE_KEY so it
-- bypasses RLS on server-only operations, while direct public/anon REST calls
-- to internal RL weights, evaluation episodes, and logs are denied.
-- =============================================================================

-- 1. Lock down Reinforcement Learning Prediction Evaluations
ALTER TABLE IF EXISTS public.rl_prediction_evaluations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Deny public access to rl_prediction_evaluations" ON public.rl_prediction_evaluations;
CREATE POLICY "Deny public access to rl_prediction_evaluations"
  ON public.rl_prediction_evaluations
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- 2. Lock down Learned RL Policy Q-Weights
ALTER TABLE IF EXISTS public.rl_policy_weights ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Deny public access to rl_policy_weights" ON public.rl_policy_weights;
CREATE POLICY "Deny public access to rl_policy_weights"
  ON public.rl_policy_weights
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- 3. Lock down Journey Prediction Logs
ALTER TABLE IF EXISTS public.journey_predictions_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Deny public access to journey_predictions_log" ON public.journey_predictions_log;
CREATE POLICY "Deny public access to journey_predictions_log"
  ON public.journey_predictions_log
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- 4. Lock down Raw Traffic Telemetry Snapshots
ALTER TABLE IF EXISTS public.traffic_snapshots ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Deny public access to traffic_snapshots" ON public.traffic_snapshots;
CREATE POLICY "Deny public access to traffic_snapshots"
  ON public.traffic_snapshots
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- 5. Bus Transit tables: read-only for public transit lookups, write restricted to service_role
ALTER TABLE IF EXISTS public.bus_stops ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read-only public bus_stops" ON public.bus_stops;
CREATE POLICY "Read-only public bus_stops"
  ON public.bus_stops
  FOR SELECT
  TO anon, authenticated
  USING (true);

ALTER TABLE IF EXISTS public.bus_routes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read-only public bus_routes" ON public.bus_routes;
CREATE POLICY "Read-only public bus_routes"
  ON public.bus_routes
  FOR SELECT
  TO anon, authenticated
  USING (true);

ALTER TABLE IF EXISTS public.bus_route_stops ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read-only public bus_route_stops" ON public.bus_route_stops;
CREATE POLICY "Read-only public bus_route_stops"
  ON public.bus_route_stops
  FOR SELECT
  TO anon, authenticated
  USING (true);

