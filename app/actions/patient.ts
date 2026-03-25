"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export type UpdateProfileResult = { ok: true } | { ok: false; error: string };

/**
 * Actualiza el perfil del paciente autenticado.
 * Solo modifica la fila cuyo `id` coincida con el usuario de la sesión actual.
 */
export async function updatePatientProfile(
  _prevState: UpdateProfileResult | null,
  formData: FormData,
): Promise<UpdateProfileResult> {
  /* ---------- validación ---------- */
  const name = String(formData.get("name") ?? "").trim();
  const ageRaw = String(formData.get("age") ?? "").trim();
  const affectedSide = String(formData.get("affected_side") ?? "").trim();
  const strokeDate = String(formData.get("stroke_date") ?? "").trim();

  if (!name) {
    return { ok: false, error: "El nombre es obligatorio." };
  }

  const age = Number(ageRaw);
  if (!ageRaw || !Number.isInteger(age) || age < 1 || age > 150) {
    return { ok: false, error: "La edad debe ser un número entero válido." };
  }

  if (affectedSide !== "left" && affectedSide !== "right") {
    return { ok: false, error: "El lado afectado debe ser 'left' o 'right'." };
  }

  if (!strokeDate || Number.isNaN(Date.parse(strokeDate))) {
    return { ok: false, error: "La fecha del ictus no es válida." };
  }

  /* ---------- autenticación ---------- */
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Debes iniciar sesión." };
  }

  /* ---------- actualización ---------- */
  const { error } = await supabase
    .from("patients")
    .update({
      name,
      age,
      affected_side: affectedSide,
      stroke_date: strokeDate,
    })
    .eq("id", user.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard");
  return { ok: true };
}
