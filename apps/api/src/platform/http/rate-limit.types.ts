import type { FastifyRequest } from "fastify";

export interface WindowState {
  count: number;
  resetAt: number;
}

export interface FixedWindowLimiterOptions {
  max: number;
  windowMs: number;
  key: (request: FastifyRequest) => string;
  now?: () => number;
  maxKeys?: number;
}
