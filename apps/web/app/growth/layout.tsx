import { RoleGate } from "@/components/role-gate";

export default function GrowthLayout({ children }: { children: React.ReactNode }) {
  return <RoleGate>{children}</RoleGate>;
}
