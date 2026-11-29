import type { SMS_TEMPLATE_SLUGS } from "./sms-templates.js";

export type SmsTemplateSlug = (typeof SMS_TEMPLATE_SLUGS)[number];

export interface SmsTemplateDef {
  slug: SmsTemplateSlug;
  label: string;
  audience: "customer" | "staff" | "supplier";
  /** The real-world moment this message is sent. */
  trigger: string;
  /** Variables the template may reference (superset; unused entries are fine). */
  variables: string[];
  /** Variables the template must reference to be operationally useful. */
  requiredVariables: string[];
  template: string;
}
