"use client";

import { FileUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { registerLabUpload } from "@/app/actions/labs";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/form";
import { createClient } from "@/lib/supabase/client";

const MAX = 10 * 1024 * 1024;
const EXT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export function LabUpload({ clinicId, patients, initialPatient }: { clinicId: string; patients: Array<{ id: string; name: string }>; initialPatient?: string }) {
  const router = useRouter();
  const [patientId, setPatientId] = useState(initialPatient ?? "");
  const [docType, setDocType] = useState("analitica_sangre");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function pick(f: File | undefined) {
    setError(null);
    if (!f) return setFile(null);
    if (!EXT[f.type]) return setError("Formato no admitido. Usa PDF, JPG, PNG o WebP.");
    if (f.size > MAX) return setError("El archivo supera los 10 MB.");
    setFile(f);
  }

  function upload() {
    if (!file || !patientId) return;
    start(async () => {
      const path = `${clinicId}/${patientId}/${crypto.randomUUID()}.${EXT[file.type]}`;
      const supabase = createClient();
      const { error: upError } = await supabase.storage.from("lab-documents").upload(path, file, { contentType: file.type, upsert: false });
      if (upError) {
        toast.error("No se pudo subir el archivo.");
        return;
      }
      const r = await registerLabUpload({ patientId, path, fileName: file.name.slice(0, 200), mime: file.type, size: file.size, docType });
      if (!r.ok || !r.id) {
        toast.error(r.message ?? "No se pudo registrar el documento.");
        return;
      }
      toast.success("Documento subido de forma privada.");
      router.push(`/analiticas/${r.id}`);
    });
  }

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Paciente *" htmlFor="lab_patient">
          <Select id="lab_patient" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="" disabled>
              Selecciona un paciente…
            </option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Tipo de documento" htmlFor="lab_type">
          <Select id="lab_type" value={docType} onChange={(e) => setDocType(e.target.value)}>
            <option value="analitica_sangre">Analítica de sangre</option>
            <option value="analitica_orina">Análisis de orina</option>
            <option value="informe_medico">Informe médico</option>
            <option value="otro">Otro estudio</option>
          </Select>
        </Field>
      </div>
      <label
        htmlFor="lab_file"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files?.[0]);
        }}
        className="flex cursor-pointer flex-col items-center gap-2 rounded-[var(--radius-card)] border border-dashed border-sand-300 bg-sand-50 px-6 py-8 text-center transition-colors hover:border-sand-300 hover:bg-white"
      >
        <FileUp className="size-5 text-ink-muted" aria-hidden />
        <span className="text-[13px] font-medium">{file ? file.name : "Arrastra el PDF o la imagen aquí, o haz clic para elegir"}</span>
        <span className="text-[11px] text-ink-faint">PDF, JPG, PNG o WebP · máximo 10 MB · almacenamiento privado en la UE</span>
        <input id="lab_file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {error && <p className="text-[11px] font-medium text-danger-600">{error}</p>}
      <div className="flex justify-end">
        <Button onClick={upload} disabled={!file || !patientId || pending}>
          {pending ? "Subiendo…" : "Subir documento"}
        </Button>
      </div>
    </div>
  );
}
