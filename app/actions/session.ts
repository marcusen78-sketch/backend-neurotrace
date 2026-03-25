"use server";

import { createClient } from "@/lib/supabase/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type StartSessionResult =
  | { ok: true; sessionId: string }
  | { ok: false; error: string };

/**
 * Crea una fila en `sessions` vinculada al paciente autenticado (`patient_id` = usuario actual).
 */
export async function startSession(): Promise<StartSessionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Debes iniciar sesión para iniciar una partida." };
  }

  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from("sessions")
    .insert({
      patient_id: user.id,
      started_at: now,
    })
    .select("id")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, sessionId: data.id };
}

export type EndSessionResult = { ok: true } | { ok: false; error: string };

/**
 * Cierra la sesión: `ended_at`, `duration_seconds`, `end_reason` y `difficulty_end`.
 * `fatigueFlag` se refleja en `end_reason` (`fatigue` vs `completed`).
 */
export async function endSession(
  sessionId: string,
  durationSeconds: number,
  fatigueFlag: boolean,
): Promise<EndSessionResult> {
  if (!sessionId || !UUID_REGEX.test(sessionId)) {
    return { ok: false, error: "Identificador de sesión no válido." };
  }

  if (
    typeof durationSeconds !== "number" ||
    !Number.isFinite(durationSeconds) ||
    durationSeconds < 0
  ) {
    return { ok: false, error: "La duración debe ser un número positivo (segundos)." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Debes iniciar sesión para cerrar la partida." };
  }

  const endedAt = new Date().toISOString();

  const { data, error } = await supabase
    .from("sessions")
    .update({
      ended_at: endedAt,
      duration_seconds: Math.round(durationSeconds),
      end_reason: fatigueFlag ? "fatigue" : "completed",
    })
    .eq("id", sessionId)
    .eq("patient_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return { ok: false, error: error.message };
  }

  if (!data) {
    return {
      ok: false,
      error: "Sesión no encontrada o no tienes permiso para modificarla.",
    };
  }

  return { ok: true };
}
