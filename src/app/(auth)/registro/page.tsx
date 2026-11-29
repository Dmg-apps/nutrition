import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isNutritionistSignupEnabled } from "@/lib/signup";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Crear cuenta de profesional" };

export default async function RegisterPage() {
  // La lista de correos autorizados se lee en cada petición, nunca en la compilación.
  await connection();
  if (!isNutritionistSignupEnabled()) redirect("/login");
  return (
    <>
      <h1 className="text-xl font-semibold tracking-[-0.015em]">Crea tu cuenta de profesional</h1>
      <p className="mb-7 mt-1 text-[13px] text-ink-muted">
        Solo los correos autorizados pueden crear una cuenta. Tus pacientes accederán después mediante una invitación tuya.
      </p>
      <RegisterForm />
    </>
  );
}
