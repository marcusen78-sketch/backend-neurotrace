import type { Json, TablesInsert } from "@/types/database";

type SessionMetricsInsert = TablesInsert<"session_metrics">;

/** Resumen agregado enviado al motor DDA para `session_metrics`. */
export type TelemetrySummaryInput = {
  reaction_times_ms?: number[];
  discovery_times_ms?: number[];
  left_reaction_times_ms?: number[];
  right_reaction_times_ms?: number[];
  left_precision_px?: number[];
  right_precision_px?: number[];
  movement_speeds?: number[];
  eye_hand_latency_ms?: number[];
  gaze_stability_variance_samples?: number[];
  precision_px_samples?: number[];
  performance_decay_by_block?: number[];
  fatigue_onset_rep?: number | null;
  neglect_index?: number | null;
  coverage_percent?: number | null;
  heatmap_grid?: Json | null;
};

function mean(values: number[] | undefined): number | null {
  if (!values?.length) return null;
  const sum = values.reduce((a, b) => a + b, 0);
  return sum / values.length;
}

function fatigueFromReactionTimes(times: number[]): number | null {
  if (times.length < 4) return null;
  const mid = Math.floor(times.length / 2);
  const first = mean(times.slice(0, mid));
  const second = mean(times.slice(mid));
  if (first === null || second === null || first <= 0) return null;
  return Math.max(0, (second - first) / first);
}

function asymmetryNormalized(left?: number[], right?: number[]): number | null {
  if (!left?.length || !right?.length) return null;
  const ml = mean(left);
  const mr = mean(right);
  if (ml === null || mr === null) return null;
  const denom = Math.abs(ml) + Math.abs(mr) + 1e-9;
  return Math.abs(ml - mr) / denom;
}

/**
 * Calcula fila para `session_metrics` a partir del resumen de telemetría.
 */
export function computeSessionMetricsRow(
  sessionId: string,
  summary: TelemetrySummaryInput,
): SessionMetricsInsert {
  const avg_reaction_time_ms = mean(summary.reaction_times_ms);
  const avg_discovery_time_ms = mean(summary.discovery_times_ms);
  const avg_eye_hand_latency_ms = mean(summary.eye_hand_latency_ms);
  const avg_movement_speed = mean(summary.movement_speeds);
  const avg_precision_px = mean(
    summary.precision_px_samples?.length
      ? summary.precision_px_samples
      : undefined,
  );
  const avg_gaze_stability_variance = mean(
    summary.gaze_stability_variance_samples,
  );

  const asymmetry_reaction = asymmetryNormalized(
    summary.left_reaction_times_ms,
    summary.right_reaction_times_ms,
  );

  const asymmetry_precision = asymmetryNormalized(
    summary.left_precision_px,
    summary.right_precision_px,
  );

  const decay = summary.performance_decay_by_block?.length
    ? mean(summary.performance_decay_by_block)
    : fatigueFromReactionTimes(summary.reaction_times_ms ?? []);

  const fatigue_index = decay;
  const fatigue_detected =
    fatigue_index != null ? fatigue_index > 0.15 : null;

  return {
    session_id: sessionId,
    avg_reaction_time_ms,
    avg_discovery_time_ms,
    avg_eye_hand_latency_ms,
    avg_movement_speed,
    avg_precision_px,
    avg_gaze_stability_variance,
    neglect_index: summary.neglect_index ?? null,
    coverage_percent: summary.coverage_percent ?? null,
    heatmap_grid: summary.heatmap_grid ?? null,
    asymmetry_reaction,
    asymmetry_precision,
    fatigue_detected,
    fatigue_onset_rep: summary.fatigue_onset_rep ?? null,
    fatigue_index,
  };
}
