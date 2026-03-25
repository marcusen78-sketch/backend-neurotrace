import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import {
  computeSessionMetricsRow,
  type TelemetrySummaryInput,
} from "@/lib/metrics/compute-session-metrics";

const finiteArray = z.array(z.number().finite());

const telemetrySummarySchema = z
  .object({
    session_id: z.string().uuid(),
    reaction_times_ms: finiteArray.optional(),
    discovery_times_ms: finiteArray.optional(),
    left_reaction_times_ms: finiteArray.optional(),
    right_reaction_times_ms: finiteArray.optional(),
    left_precision_px: finiteArray.optional(),
    right_precision_px: finiteArray.optional(),
    movement_speeds: finiteArray.optional(),
    eye_hand_latency_ms: finiteArray.optional(),
    gaze_stability_variance_samples: finiteArray.optional(),
    precision_px_samples: finiteArray.optional(),
    performance_decay_by_block: finiteArray.optional(),
    fatigue_onset_rep: z.number().int().nonnegative().nullable().optional(),
    neglect_index: z.number().finite().nullable().optional(),
    coverage_percent: z.number().finite().nullable().optional(),
    heatmap_grid: z.unknown().optional(),
  })
  .passthrough();

export type TelemetrySummaryPayload = z.infer<typeof telemetrySummarySchema>;

function mapSupabaseError(message: string, code?: string): {
  status: number;
  body: Record<string, unknown>;
} {
  const lower = message.toLowerCase();

  if (code === "23505" || lower.includes("unique")) {
    return {
      status: 409,
      body: { error: "Conflicto al guardar session_metrics.", code },
    };
  }

  if (code === "23503" || lower.includes("foreign key")) {
    return {
      status: 422,
      body: { error: "Referencia de datos inválida (session_id).", code },
    };
  }

  if (
    code === "42501" ||
    lower.includes("permission denied") ||
    lower.includes("row-level security")
  ) {
    return {
      status: 403,
      body: { error: "No autorizado para guardar métricas de sesión.", code },
    };
  }

  return {
    status: 500,
    body: {
      error: "Error al insertar en session_metrics.",
      code: code ?? null,
    },
  };
}

function summaryToInput(
  data: TelemetrySummaryPayload,
): TelemetrySummaryInput {
  const { session_id: _sid, ...rest } = data;
  return {
    ...rest,
    heatmap_grid:
      rest.heatmap_grid === undefined
        ? undefined
        : (rest.heatmap_grid as TelemetrySummaryInput["heatmap_grid"]),
  };
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Cuerpo no es JSON válido" },
      { status: 400 },
    );
  }

  const parsed = telemetrySummarySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Resumen de telemetría inválido",
        details: parsed.error.flatten(),
        issues: parsed.error.issues,
      },
      { status: 422 },
    );
  }

  const summary = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Autenticación requerida para evaluar métricas." },
      { status: 401 },
    );
  }

  const { data: sessionRow, error: sessionErr } = await supabase
    .from("sessions")
    .select("id")
    .eq("id", summary.session_id)
    .eq("patient_id", user.id)
    .maybeSingle();

  if (sessionErr) {
    return NextResponse.json({ error: sessionErr.message }, { status: 500 });
  }

  if (!sessionRow) {
    return NextResponse.json(
      { error: "Sesión no encontrada o no pertenece al paciente actual." },
      { status: 403 },
    );
  }

  const metricSource = summaryToInput(summary);
  const row = computeSessionMetricsRow(summary.session_id, metricSource);

  const hasAnyMetric = [
    row.avg_reaction_time_ms,
    row.avg_discovery_time_ms,
    row.avg_eye_hand_latency_ms,
    row.avg_movement_speed,
    row.avg_precision_px,
    row.avg_gaze_stability_variance,
    row.asymmetry_reaction,
    row.asymmetry_precision,
    row.fatigue_index,
    row.neglect_index,
    row.coverage_percent,
    row.heatmap_grid,
  ].some((v) => v !== null && v !== undefined);

  if (!hasAnyMetric) {
    return NextResponse.json(
      {
        error:
          "No hay datos numéricos suficientes en el resumen para calcular métricas.",
      },
      { status: 422 },
    );
  }

  const { data, error } = await supabase
    .from("session_metrics")
    .insert(row)
    .select(
      "id, session_id, avg_reaction_time_ms, avg_discovery_time_ms, avg_eye_hand_latency_ms, avg_movement_speed, avg_precision_px, avg_gaze_stability_variance, neglect_index, coverage_percent, heatmap_grid, asymmetry_reaction, asymmetry_precision, fatigue_detected, fatigue_onset_rep, fatigue_index",
    )
    .single();

  if (error) {
    const { status, body } = mapSupabaseError(error.message, error.code);
    if (status >= 500) {
      console.error("[metrics/evaluate] Supabase:", error.message, error);
    }
    return NextResponse.json(body, { status });
  }

  return NextResponse.json(
    {
      ok: true,
      metrics: data,
    },
    { status: 200 },
  );
}
