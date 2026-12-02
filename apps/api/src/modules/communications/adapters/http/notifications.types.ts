export type FastifyReplyLike = { sent: boolean; code: (n: number) => { send: (b: unknown) => unknown } };
