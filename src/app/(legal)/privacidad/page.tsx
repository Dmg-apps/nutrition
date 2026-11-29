import type { Metadata } from "next";

export const metadata: Metadata = { title: "Política de privacidad", robots: { index: true, follow: true } };

export default function PrivacyPage() {
  return (
    <>
      <h1>Política de privacidad</h1>
      <p className="text-xs text-ink-muted">Última actualización: 29 de noviembre de 2026</p>

      <h2>1. Qué es NutriLife</h2>
      <p>
        NutriLife es una aplicación para profesionales de la nutrición que permite gestionar su consulta: fichas de pacientes, seguimiento,
        agenda, planes nutricionales y documentos. El acceso es exclusivamente por invitación del profesional.
      </p>

      <h2>2. Responsable del tratamiento</h2>
      <p>
        El responsable de los datos de cada paciente es el profesional de la nutrición que le atiende. Para cualquier cuestión sobre esta
        aplicación puedes escribir a <a href="mailto:contact.nutrilife.app@gmail.com" className="underline">contact.nutrilife.app@gmail.com</a>.
      </p>

      <h2>3. Qué datos tratamos y para qué</h2>
      <ul>
        <li>Datos identificativos y de contacto (nombre, correo, teléfono), para gestionar el acceso y las citas.</li>
        <li>Datos de salud y hábitos (antropometría, alimentación, alergias, analíticas), para el seguimiento nutricional.</li>
        <li>Datos de uso técnicos imprescindibles para la seguridad del servicio (registro de accesos y cambios).</li>
      </ul>
      <p>
        La base jurídica es la prestación de asistencia sanitaria por un profesional sujeto a secreto (art. 9.2.h RGPD) y el consentimiento
        del paciente cuando se requiere (por ejemplo, para recibir recordatorios). El paciente puede consultar y gestionar sus consentimientos
        desde su portal.
      </p>

      <h2>4. Dónde se guardan los datos</h2>
      <p>
        Los datos se alojan en la Unión Europea (Supabase, región de Irlanda), cifrados en tránsito y en reposo, con aislamiento entre
        consultas y control de acceso por usuario.
      </p>

      <h2>5. Uso de datos de Google (Google Calendar)</h2>
      <p>
        Si el profesional conecta voluntariamente su cuenta de Google, NutriLife solicita únicamente el permiso para crear, modificar y
        eliminar eventos de su calendario (<code>calendar.events</code>), con el fin de sincronizar sus citas y generar enlaces de Google Meet.
      </p>
      <ul>
        <li>NutriLife no lee el resto de eventos ni accede al correo, contactos o archivos del usuario.</li>
        <li>En los eventos solo se incluye «Consulta NutriLife» y el nombre e inicial del paciente; nunca datos clínicos.</li>
        <li>El token de acceso se guarda cifrado y puede revocarse en cualquier momento desde la aplicación o desde la cuenta de Google.</li>
        <li>
          El uso de la información recibida de las API de Google se ajusta a la{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy" className="underline">
            Política de datos de usuario de los servicios de API de Google
          </a>
          , incluidos los requisitos de uso limitado.
        </li>
      </ul>

      <h2>6. Inteligencia artificial</h2>
      <p>
        El profesional puede usar herramientas de IA como apoyo para proponer planes o transcribir analíticas. La IA nunca toma decisiones:
        todo lo revisa y aprueba el profesional. No se envían a la IA nombres ni datos de contacto.
      </p>

      <h2>7. Con quién se comparten</h2>
      <p>
        No se venden ni se ceden datos. Solo intervienen proveedores que prestan el servicio como encargados del tratamiento
        (alojamiento, correo y, cuando se usa, IA y Google Calendar).
      </p>

      <h2>8. Tus derechos</h2>
      <p>
        Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad dirigiéndote a tu profesional
        de la nutrición o al correo indicado arriba. También puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).
      </p>

      <h2>9. Conservación</h2>
      <p>
        Los datos se conservan mientras dure la relación asistencial y los plazos legalmente exigibles para la documentación clínica. El
        profesional puede eliminar definitivamente la ficha de un paciente.
      </p>
    </>
  );
}
