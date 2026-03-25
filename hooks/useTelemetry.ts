"use client";

import { useCallback } from "react";

/** Punto compatible con `raw_telemetry` en `/api/telemetry`. */
export type TelemetryPoint = {
  x: number;
  y: number;
  t?: number;
  timestamp?: number;
} & Record<string, unknown>;

export type SendTelemetryBatchResult = {
  ok: boolean;
  status: number;
  body: unknown;
};

/** Campos opcionales alineados con columnas de `repetitions`. */
export type SendTelemetryBatchOptions = {
  target_side?: string | null;
  target_x?: number | null;
  target_y?: number | null;
  target_size?: number | null;
  hit?: boolean | null;
  reaction_time_ms?: number | null;
  discovery_time_ms?: number | null;
  eye_hand_latency_ms?: number | null;
  movement_speed?: number | null;
  precision_px?: number | null;
  gaze_stability_variance?: number | null;
  difficulty_level?: number | null;
};

async function yieldToMainForGameFrame(): Promise<void> {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      setTimeout(resolve, 0);
    });
  });
}

/**
 * @param sessionId - UUID de `sessions` (p. ej. devuelto por `startSession`).
 */
export function useTelemetry(sessionId: string | null | undefined) {
  const sendTelemetryBatch = useCallback(
    async (
      repIndex: number,
      cursorData: TelemetryPoint[],
      eyesData: TelemetryPoint[],
      options: SendTelemetryBatchOptions = {},
    ): Promise<SendTelemetryBatchResult> => {
      if (!sessionId?.trim()) {
        throw new Error(
          "useTelemetry: se requiere sessionId antes de enviar telemetría.",
        );
      }

      if (!Number.isInteger(repIndex) || repIndex < 0) {
        throw new Error("useTelemetry: repIndex debe ser un entero >= 0.");
      }

      await yieldToMainForGameFrame();

      const raw_telemetry = {
        cursor: cursorData,
        eyes: eyesData,
      };

      const payload = {
        session_id: sessionId,
        rep_index: repIndex,
        raw_telemetry,
        ...options,
      };

      const body = JSON.stringify(payload);

      await yieldToMainForGameFrame();

      const response = await fetch("/api/telemetry", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body,
      });

      let parsedBody: unknown = null;
      try {
        parsedBody = await response.json();
      } catch {
        parsedBody = null;
      }

      return {
        ok: response.ok,
        status: response.status,
        body: parsedBody,
      };
    },
    [sessionId],
  );

  return { sendTelemetryBatch };
}
