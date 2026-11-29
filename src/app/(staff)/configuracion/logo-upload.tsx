"use client";

import { ImagePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { setClinicLogo } from "@/app/actions/clinic";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function LogoUpload({ clinicId, logoUrl }: { clinicId: string; logoUrl: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex size-16 items-center justify-center overflow-hidden rounded-lg border border-sand-200 bg-sand-50">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="Logo de la consulta" className="size-full object-contain p-1" />
        ) : (
          <ImagePlus className="size-5 text-ink-faint" aria-hidden />
        )}
      </div>
      <div className="grid gap-1.5">
        <input
          type="file"
          accept="image/png,image/jpeg"
          aria-label="Logo de la consulta"
          disabled={pending}
          className="text-xs file:mr-3 file:h-7 file:rounded-md file:border file:border-sand-200 file:bg-white file:px-2.5 file:text-xs file:font-medium"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 2 * 1024 * 1024) {
              toast.error("El logo debe ser PNG o JPG y pesar menos de 2 MB.");
              return;
            }
            start(async () => {
              const path = `${clinicId}/logo-${Date.now()}.${file.type === "image/png" ? "png" : "jpg"}`;
              const { error } = await createClient().storage.from("clinic-assets").upload(path, file, { contentType: file.type });
              if (error) return void toast.error("No se pudo subir el logo.");
              const r = await setClinicLogo(path);
              (r.ok ? toast.success : toast.error)(r.message);
              router.refresh();
            });
          }}
        />
        <p className="text-[11px] text-ink-faint">PNG o JPG, fondo transparente recomendado. Aparece en todos los PDF.</p>
      </div>
      {logoUrl && (
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await setClinicLogo(null);
              (r.ok ? toast.success : toast.error)(r.message);
              router.refresh();
            })
          }
        >
          Quitar logo
        </Button>
      )}
    </div>
  );
}
