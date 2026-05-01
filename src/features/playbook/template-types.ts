/**
 * Shared types for the Template library + editor. Kept in their own module
 * so both `TemplateLibrary` and `lib/api/templates` can import without a
 * circular dependency.
 */

export type TemplateCategory =
  | "payment"
  | "silence"
  | "scope"
  | "delivery"
  | "renewal"
  | "governance"
  | "relationship";

export type TemplateTone = "friendly" | "firm" | "formal";
export type TemplateChannel = "email" | "whatsapp";

export interface Template {
  category: TemplateCategory;
  tone: TemplateTone;
  channel: TemplateChannel;
  title: string;
  body: string;
}
