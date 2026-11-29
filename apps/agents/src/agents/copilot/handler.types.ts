export interface CopilotContext {
  job: {
    id: string;
    title: string;
    description: string | null;
    status: string;
    serviceCategory: string | null;
    serviceAddress: string | null;
    town: string | null;
    neighborhood: string | null;
  };
  conversation: { id: string; state: string; displayName: string | null; language: string } | null;
  messages: Array<{ id: string; direction: string; text: string | null; transcript: string | null; createdAt: string }>;
  fingerprint: string;
}
