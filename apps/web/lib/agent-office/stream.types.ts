import type { AgentOfficeEvent } from "@nnact/shared";

export type AgentOfficeConnection = "idle" | "connecting" | "live" | "reconnecting" | "polling";

export type EventListener = (event: AgentOfficeEvent) => void;

export type StateListener = (state: AgentOfficeConnection, previous: AgentOfficeConnection) => void;
