import type { AgentOfficeConnection } from "@/lib/agent-office/stream";

export interface ConnectionBadgeProps {
  state: AgentOfficeConnection;
  className?: string;
}
