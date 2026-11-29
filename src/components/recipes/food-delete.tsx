"use client";

import { deleteFood } from "@/app/actions/recipes";
import { RowDelete } from "@/components/patients/row-delete";

export function FoodDelete({ foodId, name }: { foodId: string; name: string }) {
  return (
    <RowDelete
      action={deleteFood.bind(null, foodId)}
      title="Eliminar alimento"
      description={`Se eliminará «${name}» de tus alimentos propios.`}
    />
  );
}
