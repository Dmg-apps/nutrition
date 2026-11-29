/**
 * Crea la cuenta de nutricionista y su consulta.
 *
 *   npm run crear-nutricionista -- --email tu@correo.es --nombre "Nombre Apellido" --consulta "Mi Consulta"
 *
 * Genera una contraseña temporal aleatoria que se muestra UNA vez: cámbiala
 * al entrar (Configuración → Cambiar contraseña). Lee las claves de .env.local.
 */
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: { email: { type: "string" }, nombre: { type: "string" }, consulta: { type: "string" } },
});
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY en .env.local");
if (!values.email || !values.nombre) {
  console.error('Uso: npm run crear-nutricionista -- --email x@y.es --nombre "Nombre" [--consulta "Nombre consulta"]');
  process.exit(1);
}

const admin = createClient(url, secret, { auth: { persistSession: false } });
// Contraseña temporal que cumple la política (mayúscula, minúscula, número).
const password = `Nl${randomBytes(9).toString("base64url")}7a`;

const { data: created, error } = await admin.auth.admin.createUser({
  email: values.email,
  password,
  email_confirm: true,
});
if (error || !created.user) throw new Error(`No se pudo crear el usuario: ${error?.message}`);

const { data: clinic, error: clinicError } = await admin
  .from("clinics")
  .insert({ name: values.consulta ?? `Consulta de ${values.nombre}`, professional_name: values.nombre, email: values.email })
  .select("id")
  .single();
if (clinicError || !clinic) throw new Error(`No se pudo crear la consulta: ${clinicError?.message}`);

const { error: profileError } = await admin
  .from("profiles")
  .insert({ id: created.user.id, clinic_id: clinic.id, role: "nutritionist", full_name: values.nombre });
if (profileError) throw new Error(`No se pudo crear el perfil: ${profileError.message}`);

console.log("\nCuenta creada:");
console.log(`  Correo:               ${values.email}`);
console.log(`  Contraseña temporal:  ${password}`);
console.log("  Cámbiala al entrar en Configuración → Cambiar contraseña.\n");
