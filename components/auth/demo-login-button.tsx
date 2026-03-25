"use client";

import { useActionState } from "react";

import { signInAsDemo } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";

export function DemoLoginButton() {
  const [state, formAction, isPending] = useActionState(
    () => signInAsDemo(),
    null,
  );

  return (
    <form action={formAction} className="w-full">
      <Button
        type="submit"
        className="w-full bg-amber-600 text-white hover:bg-amber-700"
        disabled={isPending}
      >
        {isPending ? "Entrando…" : "Entrar como Ana (Demo)"}
      </Button>
      {state?.error ? (
        <p className="mt-2 text-center text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
