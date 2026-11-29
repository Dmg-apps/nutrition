import "server-only";

/**
 * Registro de profesionales SOLO por autorización expresa.
 *
 * NUTRITIONIST_SIGNUP_EMAILS (variable secreta del servidor, separada por comas)
 * contiene los correos autorizados a crear una cuenta de profesional. Si está
 * vacía, el registro no existe. Nadie más puede registrarse aunque conozca el
 * enlace. Los pacientes nunca se registran: solo entran por invitación.
 */
function allowedEmails(): string[] {
  return (process.env.NUTRITIONIST_SIGNUP_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isNutritionistSignupEnabled(): boolean {
  return allowedEmails().length > 0;
}

export function isEmailAuthorizedForSignup(email: string): boolean {
  return allowedEmails().includes(email.trim().toLowerCase());
}
