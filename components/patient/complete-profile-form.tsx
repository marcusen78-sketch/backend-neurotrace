"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { updatePatientProfile } from "@/app/actions/patient";
import type { UpdateProfileResult } from "@/app/actions/patient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

export function CompleteProfileForm() {
  const [state, formAction, isPending] = useActionState<
    UpdateProfileResult | null,
    FormData
  >(updatePatientProfile, null);
  const router = useRouter();

  useEffect(() => {
    if (state?.ok) {
      router.refresh();
    }
  }, [state, router]);

  return (
    <form action={formAction} className="space-y-4">
      {/* Nombre */}
      <div className="space-y-2">
        <Label htmlFor="name">Nombre completo</Label>
        <Input
          id="name"
          name="name"
          type="text"
          required
          placeholder="Ana García"
        />
      </div>

      {/* Edad */}
      <div className="space-y-2">
        <Label htmlFor="age">Edad</Label>
        <Input
          id="age"
          name="age"
          type="number"
          min={1}
          max={150}
          required
          placeholder="45"
        />
      </div>

      {/* Lado afectado */}
      <div className="space-y-2">
        <Label>Lado afectado</Label>
        <RadioGroup name="affected_side" defaultValue="left" required>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="left" id="side-left" />
            <Label htmlFor="side-left" className="font-normal">
              Izquierdo
            </Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="right" id="side-right" />
            <Label htmlFor="side-right" className="font-normal">
              Derecho
            </Label>
          </div>
        </RadioGroup>
      </div>

      {/* Fecha del ictus */}
      <div className="space-y-2">
        <Label htmlFor="stroke_date">Fecha del ictus</Label>
        <Input id="stroke_date" name="stroke_date" type="date" required />
      </div>

      {/* Error */}
      {state && !state.ok ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Guardando…" : "Guardar perfil"}
      </Button>
    </form>
  );
}
