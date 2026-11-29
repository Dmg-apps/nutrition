import { StaffShell } from "@/components/layout/staff-shell";
import { requireNutritionist } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const user = await requireNutritionist();
  const supabase = await createClient();
  const { data: clinic } = await supabase.from("clinics").select("name").eq("id", user.clinicId).maybeSingle();
  return (
    <StaffShell userName={user.fullName} clinicName={clinic?.name ?? ""}>
      {children}
    </StaffShell>
  );
}
