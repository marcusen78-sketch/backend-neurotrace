import Link from "next/link";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CompleteProfileForm } from "@/components/patient/complete-profile-form";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  /* ---- consultar perfil del paciente ---- */
  const { data: patient } = await supabase
    .from("patients")
    .select("name, age, affected_side, stroke_date")
    .eq("id", user.id)
    .single();

  const profileIncomplete = !patient?.name || !patient?.age;

  /* ---- si el perfil está incompleto, mostrar formulario ---- */
  if (profileIncomplete) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Completar perfil</CardTitle>
            <CardDescription>
              Antes de empezar, necesitamos algunos datos sobre ti.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CompleteProfileForm />
          </CardContent>
        </Card>
      </main>
    );
  }

  /* ---- dashboard normal ---- */
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 p-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Panel</h1>
        <p className="text-muted-foreground">
          Sesión iniciada como{" "}
          <span className="font-medium text-foreground">{patient.name}</span>
        </p>
      </div>
      <Button asChild variant="outline">
        <Link href="/">Volver al inicio</Link>
      </Button>
    </main>
  );
}
