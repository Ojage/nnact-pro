import type { TemplateVariables } from "@nnact/shared";

export interface MessageRenderResult {
  subject: string;
  body: string;
  variables: TemplateVariables;
}
