import type { Metadata } from "next";
import Link from "next/link";
import { isNutritionistSignupEnabled } from "@/lib/signup";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Iniciar sesión" };

const NOTICES: Record<string, string> = {
  enlace_invalido: "El enlace no es válido o ha caducado. Solicita uno nuevo.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const { aviso } = await searchParams;
  const signupOpen = isNutritionistSignupEnabled();
  return (
    <>
      <h1 className="text-xl font-semibold tracking-[-0.015em]">Iniciar sesión</h1>
      <p className="mb-7 mt-1 text-[13px] text-ink-muted">Accede a tu consulta o a tu portal de paciente.</p>
      <LoginForm notice={aviso ? NOTICES[aviso] : undefined} />
      {signupOpen && (
        <div className="mt-8 border-t border-sand-200 pt-6 text-center text-[13px] text-ink-muted">
          ¿Te han autorizado como profesional?{" "}
          <Link href="/registro" className="font-medium text-ink underline-offset-4 hover:underline">
            Crear cuenta de profesional
          </Link>
        </div>
      )}
    </>
  );
}
