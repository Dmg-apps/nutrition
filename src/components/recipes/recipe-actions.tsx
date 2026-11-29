"use client";

import { Copy, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { deleteRecipe, duplicateRecipe } from "@/app/actions/recipes";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function RecipeActions({ recipeId, name }: { recipeId: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" asChild>
        <Link href={`/recetario/${recipeId}/editar`}>
          <Pencil /> Editar
        </Link>
      </Button>
      <Button
        variant="outline"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await duplicateRecipe(recipeId);
            if (r && !r.ok) toast.error(r.message);
          })
        }
      >
        <Copy /> {pending ? "Duplicando…" : "Duplicar"}
      </Button>
      <ConfirmDialog
        title="Eliminar receta"
        description={`Se eliminará «${name}» del recetario. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        onConfirm={async () => {
          const r = await deleteRecipe(recipeId);
          if (r && !r.ok) toast.error(r.message);
        }}
        trigger={
          <Button variant="ghost" size="icon" aria-label="Eliminar receta" className="text-danger-600 hover:bg-danger-50">
            <Trash2 />
          </Button>
        }
      />
    </div>
  );
}
