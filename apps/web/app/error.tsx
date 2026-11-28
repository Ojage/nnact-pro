"use client";

import { QueryProblem } from "@/components/resilience/QueryProblem";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <QueryProblem
        className="w-full max-w-md"
        error={error}
        title="This page couldn't load"
        onRetry={reset}
      />
    </div>
  );
}
