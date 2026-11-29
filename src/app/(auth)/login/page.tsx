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
      <h1 className="text-xl font-semibold tracking-[-0.015em]">Iniciar sesión</h1>
      <p className="mb-7 mt-1 text-[13px] text-ink-muted">Accede a tu consulta o a tu portal de paciente.</p>
      <LoginForm notice={aviso ? NOTICES[aviso] : undefined} />
    </>
  );
}
