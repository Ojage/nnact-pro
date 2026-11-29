import type { AgentId } from "@nnact/shared";

export type AgentLeaseState = "pending" | "leased" | "completed" | "dead";

export interface AgentLease {
  id: string;
  agentId: AgentId;
  orgId: string | null;
  leaseKey: string;
  task: string;
  payload: Record<string, unknown>;
  state: AgentLeaseState;
  attempts: number;
  maxAttempts: number;
  claimedAt: string | null;
  expiresAt: string | null;
  nextAttemptAt: string;
  completedAt: string | null;
  lastError: string | null;
}

export interface AgentDeadLetter {
  id: string;
  leaseId: string;
  agentId: AgentId;
  orgId: string | null;
  leaseKey: string;
  task: string;
  attempts: number;
  error: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface AgentLeaseEnqueueInput {
  agentId: AgentId;
  orgId?: string | null;
  leaseKey: string;
  task: string;
  payload?: Record<string, unknown>;
  maxAttempts?: number;
  nextAttemptAt?: Date | string;
}

export interface AgentLeaseAcquireInput {
  agentId: AgentId;
  leaseKey: string;
  ttlMs: number;
  now?: Date;
}

export interface AgentLeaseRenewInput {
  lease: AgentLease;
  ttlMs: number;
  now?: Date;
}

export interface AgentLeaseReleaseInput {
  lease: AgentLease;
  now?: Date;
}

export interface AgentLeaseRetryInput {
  lease: AgentLease;
  error: string;
  delayMs: number;
  now?: Date;
}

export interface AgentLeaseDeadLetterInput {
  lease: AgentLease;
  error: string;
  now?: Date;
}

export interface AgentLeaseDueInput {
  agentId: AgentId;
  limit?: number;
  now?: Date;
}

export interface AgentLeaseStore {
  enqueue(input: AgentLeaseEnqueueInput): Promise<AgentLease>;
  due(input: AgentLeaseDueInput): Promise<AgentLease[]>;
  acquire(input: AgentLeaseAcquireInput): Promise<AgentLease | null>;
  renew(input: AgentLeaseRenewInput): Promise<AgentLease | null>;
  release(input: AgentLeaseReleaseInput): Promise<AgentLease>;
  retry(input: AgentLeaseRetryInput): Promise<AgentLease>;
  deadLetter(input: AgentLeaseDeadLetterInput): Promise<AgentDeadLetter>;
}

export interface InMemoryAgentLeaseStore extends AgentLeaseStore {
  get(agentId: AgentId, leaseKey: string): Promise<AgentLease | null>;
  list(): Promise<AgentLease[]>;
  listDeadLetters(): Promise<AgentDeadLetter[]>;
}
