import type { MESSAGE_TEMPLATE_KINDS } from "./message-templates.js";

// Shared customer message templates. Rendering, variable extraction, and
// validation live here so the web editor, the API, and tests agree on what a
// template may reference. Templates use Mustache-style syntax: {{variable}}
// substitution and {{#name}}…{{/name}} sections that render only when the
// variable is truthy. Unknown variables render empty; emails are plain text,
// so values are never HTML-escaped.
export type TemplateVariables = Record<string, string | number | null | undefined>;

export type TemplateToken =
  | { type: "text"; text: string }
  | { type: "var"; name: string }
  | { type: "open"; name: string }
  | { type: "close"; name: string };

export type MessageTemplateKind = (typeof MESSAGE_TEMPLATE_KINDS)[number];

export interface TemplateValidation {
  /** Variables referenced but not defined for this template kind. */
  unknown: string[];
  /** Variables this kind must reference but the template does not use. */
  missingRequired: string[];
}
