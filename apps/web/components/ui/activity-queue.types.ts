export type ActivityJob = {
  id: string;
  status: "queued" | "running" | "completed" | "failed" | "retry";
};
