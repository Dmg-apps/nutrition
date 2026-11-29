import type { Metadata } from "next";

export const metadata: Metadata = { title: "Condiciones del servicio", robots: { index: true, follow: true } };

export default function TermsPage() {
  return (
    <>
      <h1>Condiciones del servicio</h1>
      <p className="text-xs text-ink-muted">Última actualización: 29 de noviembre de 2026</p>

      <h2>1. Objeto</h2>
      <p>
        NutriLife es una herramienta de gestión para profesionales de la nutrición y de seguimiento para sus pacientes. El acceso es solo por
        invitación.
      </p>

      <h2>2. Uso profesional</h2>
      <p>
        La aplicación es una herramienta de apoyo. Los cálculos, propuestas de planes e interpretaciones generadas con ayuda de la IA son
        orientativos y deben ser revisados y aprobados por el profesional, que mantiene en todo momento la responsabilidad clínica. NutriLife
        no diagnostica ni sustituye la atención sanitaria.
      </p>

      <h2>3. Cuentas y seguridad</h2>
      <p>
        Cada usuario es responsable de custodiar sus credenciales. El profesional es responsable de los datos que introduce y de contar con la
        base jurídica adecuada para tratarlos.
      </p>

      <h2>4. Integraciones de terceros</h2>
      <p>
        La conexión con servicios externos (como Google Calendar) es voluntaria y puede desactivarse en cualquier momento desde la
        configuración.
      </p>

      <h2>5. Disponibilidad</h2>
      <p>El servicio se ofrece en fase beta y puede sufrir cambios o interrupciones puntuales.</p>

      <h2>6. Contacto</h2>
      <p>
        <a href="mailto:contact.nutrilife.app@gmail.com" className="underline">
          contact.nutrilife.app@gmail.com
        </a>
      </p>
    </>
  );
}
