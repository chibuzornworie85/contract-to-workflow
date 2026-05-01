import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  clearTemplateOverride,
  setTemplateOverride,
} from "@/lib/api/templates";
import { logActivity } from "@/lib/api/activity";
import { toast } from "sonner";
import { RotateCcw } from "lucide-react";
import type {
  Template,
  TemplateCategory,
  TemplateChannel,
  TemplateTone,
} from "@/features/playbook/template-types";

interface TemplateEditDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** The template id (stable across renders). */
  id: string;
  /** Current effective template (default + override applied). */
  current: Template;
  /** The pristine default before any override. Powers Reset. */
  defaultTemplate: Template;
  /** Whether an override is currently in place. */
  overridden: boolean;
}

const CATEGORIES: TemplateCategory[] = [
  "payment",
  "silence",
  "scope",
  "delivery",
  "renewal",
  "governance",
  "relationship",
];
const TONES: TemplateTone[] = ["friendly", "firm", "formal"];
const CHANNELS: TemplateChannel[] = ["email", "whatsapp"];

export function TemplateEditDialog({
  open,
  onOpenChange,
  id,
  current,
  defaultTemplate,
  overridden,
}: TemplateEditDialogProps) {
  const [draft, setDraft] = useState<Template>(current);

  useEffect(() => {
    if (open) setDraft(current);
  }, [open, current]);

  function diffFromDefault(): Partial<Template> {
    const out: Partial<Template> = {};
    if (draft.title !== defaultTemplate.title) out.title = draft.title;
    if (draft.body !== defaultTemplate.body) out.body = draft.body;
    if (draft.category !== defaultTemplate.category) out.category = draft.category;
    if (draft.tone !== defaultTemplate.tone) out.tone = draft.tone;
    if (draft.channel !== defaultTemplate.channel) out.channel = draft.channel;
    return out;
  }

  function save() {
    const override = diffFromDefault();
    if (Object.keys(override).length === 0) {
      // No change vs default — clear any existing override
      clearTemplateOverride(id);
      logActivity({
        contractId: null,
        kind: "generic",
        message: `Template reverted to default`,
        detail: defaultTemplate.title,
      });
      toast.info("Template reverted to default");
    } else {
      setTemplateOverride(id, override);
      logActivity({
        contractId: null,
        kind: "generic",
        message: `Template updated: ${draft.title}`,
        detail: `${Object.keys(override).join(", ")} edited`,
      });
      toast.success(`"${draft.title}" updated`);
    }
    onOpenChange(false);
  }

  function reset() {
    clearTemplateOverride(id);
    setDraft(defaultTemplate);
    logActivity({
      contractId: null,
      kind: "generic",
      message: `Template reset: ${defaultTemplate.title}`,
    });
    toast.info("Template reset to default");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            Edit template
          </DialogTitle>
          <DialogDescription>
            Tune the title, body, tone, channel, or category. Changes persist
            in your browser; click Reset to restore the engine default.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <Field label="Title">
            <input
              type="text"
              value={draft.title}
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
              className="w-full rounded-md border border-s200 bg-white px-2.5 py-1.5 text-[13px] font-semibold text-ink outline-none focus:border-brand-500"
            />
          </Field>

          <Field
            label="Body"
            hint="Square-bracket placeholders like [date], [client] are highlighted in the card preview."
          >
            <textarea
              value={draft.body}
              onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))}
              spellCheck
              className="h-44 w-full resize-none rounded-md border border-s200 bg-white p-2.5 font-mono text-[12px] leading-relaxed text-ink outline-none focus:border-brand-500"
            />
          </Field>

          <div className="grid grid-cols-3 gap-3">
            <Field label="Category">
              <select
                value={draft.category}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, category: e.target.value as TemplateCategory }))
                }
                className="w-full rounded-md border border-s200 bg-white px-2 py-1.5 text-[12px] text-ink outline-none focus:border-brand-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Tone">
              <select
                value={draft.tone}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, tone: e.target.value as TemplateTone }))
                }
                className="w-full rounded-md border border-s200 bg-white px-2 py-1.5 text-[12px] text-ink outline-none focus:border-brand-500"
              >
                {TONES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Channel">
              <select
                value={draft.channel}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, channel: e.target.value as TemplateChannel }))
                }
                className="w-full rounded-md border border-s200 bg-white px-2 py-1.5 text-[12px] text-ink outline-none focus:border-brand-500"
              >
                {CHANNELS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
          </div>

          {overridden && (
            <div className="flex items-center gap-1.5 rounded-md border border-brand-100 bg-brand-50/60 p-2 text-[11.5px] text-brand-700">
              <Badge variant="brand" size="sm">Edited</Badge>
              You have a custom version of this template.
            </div>
          )}
        </div>

        <DialogFooter className="sm:justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={reset}
            disabled={!overridden}
            className="gap-1 text-[11.5px]"
          >
            <RotateCcw className="h-3 w-3" /> Reset to default
          </Button>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-[11.5px]"
            >
              Cancel
            </Button>
            <Button size="sm" onClick={save} className="text-[11.5px]">
              Save
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
        {label}
      </div>
      {children}
      {hint && <div className="mt-1 text-[10.5px] text-ink-faint">{hint}</div>}
    </div>
  );
}
