"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionUser, homeFor } from "@/lib/auth";
import { siteUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom, passwordSchema, type ActionState } from "@/lib/validation";

const loginSchema = z.object({
  email: z.email("Introduce un correo válido").trim().toLowerCase(),
  password: z.string().min(1, "Introduce tu contraseña"),
});

export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    // Mensaje genérico: no revelamos si el correo existe.
    return { ok: false, message: "Correo o contraseña incorrectos." };
  }
  const user = await getSessionUser();
  if (!user) {
    await supabase.auth.signOut();
    return { ok: false, message: "Tu cuenta no tiene un perfil activo. Contacta con tu nutricionista." };
  }
  redirect(homeFor(user.role));
}

export async function requestPasswordReset(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ email: z.email("Introduce un correo válido").trim().toLowerCase() }).safeParse(
    Object.fromEntries(formData),
  );
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl()}/auth/confirm?next=/cuenta/contrasena`,
  });
  // Siempre la misma respuesta, exista o no la cuenta.
  return { ok: true, message: "Si el correo está registrado, recibirás un enlace para restablecer la contraseña." };
}

const newPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Las contraseñas no coinciden" });

export async function updatePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = newPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return {
      ok: false,
      message:
        error.code === "same_password"
          ? "La nueva contraseña debe ser distinta de la anterior."
          : "No se pudo actualizar la contraseña. Vuelve a solicitar el enlace.",
    };
  }
  const user = await getSessionUser();
  redirect(user ? homeFor(user.role) : "/login");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
