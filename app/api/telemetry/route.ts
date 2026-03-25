import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

const telemetryPointSchema = z
  .object({
    x: z.number().finite(),
    y: z.number().finite(),
    t: z.number().finite().optional(),
    timestamp: z.number().finite().optional(),
  })
  .passthrough();

/** JSONB a ~60fps: series de cursor y mirada (ojo-mano). */
const rawTelemetrySchema = z.preprocess(
  (raw) => {
    if (typeof raw !== "object" || raw === null) return raw;
    const o = raw as Record<string, unknown>;
    if (!("eyes" in o) && "ocular" in o) {
      return { ...o, eyes: o.ocular };
    }
    return o;
  },
  z
    .object({
      cursor: z.array(telemetryPointSchema),
      eyes: z.array(telemetryPointSchema),
    })
    .passthrough(),
);

const repetitionPayloadSchema = z
  .object({
    session_id: z.string().uuid(),
    rep_index: z.number().int().nonnegative(),
    raw_telemetry: rawTelemetrySchema,
    target_side: z.string().nullable().optional(),
    target_x: z.number().finite().nullable().optional(),
    target_y: z.number().finite().nullable().optional(),
    target_size: z.number().finite().nullable().optional(),
    hit: z.boolean().nullable().optional(),
    reaction_time_ms: z.number().finite().nullable().optional(),
    discovery_time_ms: z.number().finite().nullable().optional(),
    eye_hand_latency_ms: z.number().finite().nullable().optional(),
    movement_speed: z.number().finite().nullable().optional(),
    precision_px: z.number().finite().nullable().optional(),
    gaze_stability_variance: z.number().finite().nullable().optional(),
    difficulty_level: z.number().int().nullable().optional(),
  })
  .passthrough();

export type TelemetryRepetitionPayload = z.infer<
  typeof repetitionPayloadSchema
>;

function mapSupabaseInsertError(message: string, code?: string): {
  status: number;
  body: Record<string, unknown>;
} {
  const lower = message.toLowerCase();

  if (code === "23505" || lower.includes("duplicate") || lower.includes("unique")) {
    return {
      status: 409,
      body: {
        error: "Conflicto: violación de unicidad en repetitions.",
        code,
      },
    };
  }

  if (code === "23503" || lower.includes("foreign key")) {
    return {
      status: 422,
      body: {
        error: "Referencia inválida: la sesión no existe o no tienes acceso.",
        code,
      },
    };
  }

  if (
    code === "42501" ||
    lower.includes("permission denied") ||
    lower.includes("row-level security")
  ) {
    return {
      status: 403,
      body: {
        error: "No autorizado para insertar telemetría.",
        code,
      },
    };
  }

  return {
    status: 500,
    body: {
      error: "Error al guardar la telemetría en la base de datos.",
      code: code ?? null,
    },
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

  const parsed = repetitionPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validación incorrecta",
        details: parsed.error.flatten(),
        issues: parsed.error.issues,
      },
      { status: 422 },
    );
  }

  const p = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Autenticación requerida." },
      { status: 401 },
    );
  }

  const { data: sessionRow, error: sessionErr } = await supabase
    .from("sessions")
    .select("id")
    .eq("id", p.session_id)
    .eq("patient_id", user.id)
    .maybeSingle();

  if (sessionErr) {
    return NextResponse.json(
      { error: sessionErr.message },
      { status: 500 },
    );
  }

  if (!sessionRow) {
    return NextResponse.json(
      { error: "Sesión no encontrada o no pertenece al paciente actual." },
      { status: 403 },
    );
  }

  const rawTelemetry = p.raw_telemetry as Json;

  const { data, error } = await supabase
    .from("repetitions")
    .insert({
      session_id: p.session_id,
      rep_index: p.rep_index,
      raw_telemetry: rawTelemetry,
      target_side: p.target_side ?? null,
      target_x: p.target_x ?? null,
      target_y: p.target_y ?? null,
      target_size: p.target_size ?? null,
      hit: p.hit ?? null,
      reaction_time_ms: p.reaction_time_ms ?? null,
      discovery_time_ms: p.discovery_time_ms ?? null,
      eye_hand_latency_ms: p.eye_hand_latency_ms ?? null,
      movement_speed: p.movement_speed ?? null,
      precision_px: p.precision_px ?? null,
      gaze_stability_variance: p.gaze_stability_variance ?? null,
      difficulty_level: p.difficulty_level ?? null,
    })
    .select("id")
    .single();

  if (error) {
    const { status, body: errBody } = mapSupabaseInsertError(
      error.message,
      error.code,
    );
    if (status >= 500) {
      console.error("[telemetry] Supabase:", error.message, error);
    }
    return NextResponse.json(errBody, { status });
  }

  return NextResponse.json(
    {
      ok: true,
      inserted: true,
      id: data?.id ?? null,
      counts: {
        cursor: p.raw_telemetry.cursor.length,
        eyes: p.raw_telemetry.eyes.length,
      },
    },
    { status: 200 },
  );
}
