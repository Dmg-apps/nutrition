import { StaffShell } from "@/components/layout/staff-shell";
import { requireNutritionist } from "@/lib/auth";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const user = await requireNutritionist();
  return <StaffShell userName={user.fullName}>{children}</StaffShell>;
}
