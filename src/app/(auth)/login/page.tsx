import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Iniciar sesión" };

const NOTICES: Record<string, string> = {
  enlace_invalido: "El enlace no es válido o ha caducado. Solicita uno nuevo.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const { aviso } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Bienvenida de nuevo</h1>
      <p className="mb-8 mt-1 text-sm text-ink-muted">Accede a tu consulta o a tu portal de paciente.</p>
      <LoginForm notice={aviso ? NOTICES[aviso] : undefined} />
    </>
  );
}
