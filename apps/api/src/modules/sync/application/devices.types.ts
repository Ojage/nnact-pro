import type { SyncDeviceHealthDTO } from "@nnact/shared";

export interface DeviceTouch {
  orgId: string;
  deviceId: string;
  userId: string | null;
  kind: "push" | "pull";
  bucket?: string;
  cursor?: string;
}

export interface DeviceHealthInput extends SyncDeviceHealthDTO {
  orgId: string;
  userId: string | null;
}
