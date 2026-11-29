export interface TriageContext {
  job: {
    id: string;
    title: string | null;
    description: string | null;
    status: string;
    serviceCategory: string | null;
    serviceAddress: string | null;
    town: string | null;
    neighborhood: string | null;
  };
  fingerprint: string;
}
