/**
 * Customer messages, notifications, push tokens and SMS settings.
 *
 * This file is the module's public API: other modules import from here,
 * never from its internal folders. Its HTTP routes live in routes.ts.
 */

// Public API used by other modules.
export { resolveCategorySender, resolveSmtpConfig, sendEmail, type SmtpConfig } from "./adapters/email/mailer.js";
export { renderBookingConfirmationEmailHtml, renderNewsletterWelcomeEmailHtml, renderPortalLinkEmailHtml } from "./adapters/email/templates.js";
export { requestOtp, verifyOtp } from "./adapters/sms/otp.js";
export { normalizePhone } from "./adapters/sms/phone.js";
export { isSmsConfigured, sendSms } from "./adapters/sms/sms.js";
export { sendSmsTemplate } from "./adapters/sms/templates.js";
export { notifyAdvanceRequestedToOffice, notifyComebackEscalatedToOwner, notifyComebackReportedToOffice, notifyExpenseSubmittedToOffice, notifyReimbursementSubmittedToOffice, notifyVoiceNoteReceived } from "./application/notify-office.js";
export { listOfficeStaffUserIds } from "./application/notify-office.js";
export { safeNotifyUser } from "./application/notify-user.js";
export { renderMessageTemplate } from "./domain/message-templates.js";
