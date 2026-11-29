import type { Metadata } from "next";
import { Logo } from "@/components/brand/logo";
import { requireUser } from "@/lib/auth";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Crear contraseña" };

export default async function PasswordPage() {
  const user = await requireUser();
  return (
    <main className="flex min-h-dvh items-center justify-center bg-white px-6 py-12">
      <div className="w-full max-w-sm">
        <Logo className="mb-10" />
        <h1 className="text-xl font-semibold tracking-[-0.015em]">Crea tu contraseña</h1>
        <p className="mb-7 mt-1 text-[13px] text-ink-muted">
          Hola, {user.fullName}. Elige una contraseña segura para acceder a NutriLife.
        </p>
        <PasswordForm />
      </div>
    </main>
  );
}
