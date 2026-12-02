import type { NotificationDTO } from "@nnact/shared";

export type LiveNotificationHandlers = {
  onUnreadCount?: (count: number) => void;
  onNotification?: (notification: NotificationDTO) => void;
  onFieldRefresh?: (reason: string, jobId?: string) => void;
};
