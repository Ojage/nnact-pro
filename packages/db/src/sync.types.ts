import type { syncChanges, syncConflicts, syncDevices, syncOperations } from "./sync.js";

export type SyncOperation = typeof syncOperations.$inferSelect;

export type SyncConflict = typeof syncConflicts.$inferSelect;

export type SyncChange = typeof syncChanges.$inferSelect;

export type SyncDevice = typeof syncDevices.$inferSelect;
