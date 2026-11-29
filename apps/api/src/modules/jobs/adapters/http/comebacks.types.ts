import type { verifiedClaims } from "../../../../platform/auth/authorization.js";
import type { comebackCases } from "@nnact/db";
import type { ComebackCaseDetailDTO, ComebackCaseListItemDTO } from "@nnact/shared";

export type Claims = NonNullable<Awaited<ReturnType<typeof verifiedClaims>>>;

export type CaseRow = typeof comebackCases.$inferSelect;

export type ListItem = ComebackCaseListItemDTO;

export type Detail = ComebackCaseDetailDTO;

export type Reply = import("fastify").FastifyReply;

export type FastifyRequest = import("fastify").FastifyRequest;
