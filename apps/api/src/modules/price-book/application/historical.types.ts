import type { HistoricalImportRow } from "@nnact/shared";

export type RawRow = Omit<HistoricalImportRow, "matchedItemId" | "suggestedName">;
