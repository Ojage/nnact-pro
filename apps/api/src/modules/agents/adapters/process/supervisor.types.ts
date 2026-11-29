export type SupervisorLogger = {
  info(message: string): void;
  error(message: string): void;
};

export type ProcessResult = {
  ok: boolean;
  started?: boolean;
  pid?: number;
  error?: string;
};
