import type { customerAppointmentRequests, customerNotificationReads, customerPortalPreferences, customerSupportRequests } from "./customer-portal.js";

export type CustomerPortalPreference = typeof customerPortalPreferences.$inferSelect;

export type CustomerAppointmentRequest = typeof customerAppointmentRequests.$inferSelect;

export type CustomerSupportRequest = typeof customerSupportRequests.$inferSelect;

export type CustomerNotificationRead = typeof customerNotificationReads.$inferSelect;
