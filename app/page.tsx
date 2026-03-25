import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DemoLoginButton } from "@/components/auth/demo-login-button";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-2xl font-semibold tracking-tight">Inicio</h1>
      <div className="flex gap-3">
        <Button asChild variant="default">
          <Link href="/login">Iniciar sesión</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/signup">Crear cuenta</Link>
        </Button>
      </div>
      <div className="flex w-full max-w-xs items-center gap-3">
        <span className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted-foreground">o</span>
        <span className="h-px flex-1 bg-border" />
      </div>
      <div className="w-full max-w-xs">
        <DemoLoginButton />
      </div>
    </main>
  );
}
