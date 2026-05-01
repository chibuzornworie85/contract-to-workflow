import { useEffect, useMemo, useState } from "react";
import type { Contract } from "@/types/contract";
import { formatMoney, formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DataState } from "@/components/ui/data-state";
import { Check, Search } from "lucide-react";
import { toast } from "sonner";
import { logActivity } from "@/lib/api/activity";
import { useCopiedFlash } from "@/lib/use-copied-flash";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { isConnected } from "@/lib/api/integrations";
import {
  subscribe as subscribeTemplates,
  withOverride,
} from "@/lib/api/templates";
import { TemplateEditDialog } from "@/features/playbook/TemplateEditDialog";
import type {
  Template,
  TemplateCategory,
  TemplateTone,
} from "@/features/playbook/template-types";

interface TemplateLibraryProps {
  contract: Contract;
}

interface TemplateWithMeta extends Template {
  id: string;
  default: Template;
  overridden: boolean;
}

const CATEGORY_VARIANTS: Record<TemplateCategory, "danger" | "caution" | "brand" | "success" | "neutral"> = {
  payment: "danger",
  silence: "caution",
  scope: "brand",
  delivery: "success",
  renewal: "neutral",
  governance: "neutral",
  relationship: "neutral",
};

const TONE_VARIANTS: Record<TemplateTone, "caution" | "danger" | "neutral"> = {
  friendly: "neutral",
  firm: "caution",
  formal: "danger",
};

export function TemplateLibrary({ contract }: TemplateLibraryProps) {
  const [filter, setFilter] = useState("");
  // Re-render when overrides change so edited templates take effect immediately
  const [overrideTick, setOverrideTick] = useState(0);
  useEffect(() => subscribeTemplates(() => setOverrideTick((t) => t + 1)), []);

  const templates = useMemo(() => buildTemplates(contract), [contract]);
  const effective: TemplateWithMeta[] = useMemo(
    () =>
      templates.map((t) => {
        const merged = withOverride(t);
        return {
          ...merged,
          default: { category: t.category, tone: t.tone, channel: t.channel, title: t.title, body: t.body },
        };
      }),
    // overrideTick triggers recomputation; templates is keyed off contract memo
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [templates, overrideTick],
  );

  const f = filter.trim().toLowerCase();
  const visible = f
    ? effective.filter((t) =>
        (t.title + " " + t.body + " " + t.category + " " + t.tone + " " + t.channel)
          .toLowerCase()
          .includes(f),
      )
    : effective;

  const categories = Array.from(new Set(effective.map((t) => t.category)));
  const editedCount = effective.filter((t) => t.overridden).length;

  return (
    <section className="space-y-3">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Pre-written, situation-tagged
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          Template library
        </h3>
        <p className="mt-1 max-w-2xl text-[13px] text-ink-soft">
          Every message you might need, copy-ready. Filtered by what's
          happening in this engagement.{" "}
          <b className="font-semibold text-ink">{effective.length} templates</b>{" "}
          · <b className="font-semibold text-ink">{categories.length} categories</b>
          {editedCount > 0 && (
            <>
              {" · "}
              <b className="font-semibold text-brand-700">{editedCount} edited</b>
            </>
          )}
          .
        </p>
      </header>

      <div className="flex items-center gap-3">
        <div className="flex flex-1 items-center gap-2 rounded-lg border border-s200 bg-white px-3 py-2 shadow-soft">
          <Search className="h-3.5 w-3.5 text-ink-faint" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search by situation, tone, or channel… (e.g. 'late payment', 'firm', 'email')"
            className="flex-1 bg-transparent text-[13px] outline-none placeholder:text-ink-faint"
          />
        </div>
        <span className="flex-none text-[11px] text-ink-muted">
          {visible.length} result{visible.length === 1 ? "" : "s"}
        </span>
      </div>

      <DataState
        empty={
          visible.length === 0
            ? `No templates match "${filter}". Try a broader query or clear the filter.`
            : null
        }
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((t) => (
            <TemplateCard key={t.id} template={t} />
          ))}
        </div>
      </DataState>
    </section>
  );
}

function TemplateCard({ template }: { template: TemplateWithMeta }) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const interpolatedBody = interpolatePlaceholders(template.body);
  const integrationId = template.channel === "whatsapp" ? "whatsapp" : "gmail";
  const integrationName =
    template.channel === "whatsapp" ? "WhatsApp Business" : "Gmail";
  const slackId = "slack";
  const slackConnected = isConnected(slackId);
  const channelConnected = isConnected(integrationId);

  const [copied, flashCopied] = useCopiedFlash(1500);
  function handleCopy() {
    void navigator.clipboard.writeText(interpolatedBody).then(
      () => {
        flashCopied();
        toast.success("Template copied", { duration: 1800 });
        logActivity({
          contractId: null,
          kind: "template.copied",
          message: `Copied "${template.title}"`,
        });
      },
      () => toast.error("Couldn't copy"),
    );
  }

  return (
    <>
      <Card className="bg-white p-4 ring-s200 shadow-soft">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <Badge variant={CATEGORY_VARIANTS[template.category]} size="sm">
            {template.category}
          </Badge>
          <Badge variant={TONE_VARIANTS[template.tone]} size="sm">
            {template.tone}
          </Badge>
          <Badge variant="neutral" size="sm">{template.channel}</Badge>
          {template.overridden && (
            <Badge variant="brand" size="sm" title="Edited by you">Edited</Badge>
          )}
        </div>
        <div className="text-[13.5px] font-semibold text-ink">{template.title}</div>
        <p className="mt-1.5 line-clamp-3 text-[12px] italic leading-relaxed text-ink-soft">
          "<HighlightedBody body={template.body} />"
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            className={`text-[11.5px] transition-colors ${
              copied ? "bg-success-500 hover:bg-success-500/90" : ""
            }`}
            onClick={handleCopy}
          >
            {copied ? (
              <>
                <Check className="h-3 w-3" strokeWidth={3} /> Copied
              </>
            ) : (
              "Copy"
            )}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="text-[11.5px]"
            onClick={() => setPreviewOpen(true)}
          >
            Send
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="text-[11.5px]"
            onClick={() => setEditOpen(true)}
          >
            Edit
          </Button>
        </div>
      </Card>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">Send: {template.title}</DialogTitle>
            <DialogDescription>
              Review the message before it's sent.
              {!channelConnected && !slackConnected && (
                <>
                  {" "}
                  No <b>{integrationName}</b> or Slack integration is connected — this
                  is a dry-run preview.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="my-2 rounded-lg border border-s200 bg-s100/40 p-4">
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
              {template.channel === "whatsapp" ? "WhatsApp message" : "Email body"}
            </div>
            <p className="text-[12.5px] leading-relaxed text-ink whitespace-pre-wrap">
              {interpolatedBody}
            </p>
          </div>
          <DialogFooter className="sm:justify-between">
            <Button variant="ghost" size="sm" onClick={() => setPreviewOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => {
                logActivity({
                  contractId: null,
                  kind: "template.sent",
                  message: `Sent "${template.title}"`,
                  detail: channelConnected
                    ? `via ${integrationName}`
                    : slackConnected
                      ? "via Slack"
                      : "dry run (no integration connected)",
                });
                toast.success(`"${template.title}" sent`, {
                  description: channelConnected
                    ? `Routed via ${integrationName}.`
                    : slackConnected
                      ? "Routed via Slack."
                      : "Dry run — connect an integration to actually send.",
                });
                setPreviewOpen(false);
              }}
            >
              {channelConnected || slackConnected
                ? `Send via ${channelConnected ? integrationName : "Slack"}`
                : "Send (dry run)"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TemplateEditDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        id={template.id}
        current={{
          category: template.category,
          tone: template.tone,
          channel: template.channel,
          title: template.title,
          body: template.body,
        }}
        defaultTemplate={template.default}
        overridden={template.overridden}
      />
    </>
  );
}

/** Replace square-bracket placeholders with the next obvious value where we can. */
function interpolatePlaceholders(body: string): string {
  const today = new Date();
  const inSeven = new Date(today);
  inSeven.setDate(today.getDate() + 7);
  return body
    .replace(/\[date\]/gi, formatDate(today.toISOString().slice(0, 10)))
    .replace(/\[next date\]/gi, formatDate(inSeven.toISOString().slice(0, 10)));
}

function HighlightedBody({ body }: { body: string }) {
  const parts = body.split(/(\[[^\]]+\])/g);
  return (
    <>
      {parts.map((part, i) =>
        /^\[[^\]]+\]$/.test(part) ? (
          <mark
            key={i}
            className="rounded bg-caution-100 px-1 font-mono text-[11px] not-italic text-caution-700"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

/* ── derive defaults using the contract's parties + invoice + total ─── */

function buildTemplates(contract: Contract): (Template & { id: string })[] {
  const fin = contract.extraction.financial;
  const total = formatMoney(fin.total_value, fin.currency);
  const inv = fin.invoice_reference;
  const client = contract.extraction.parties.find((p) => p.role === "Client");
  const clientFirst = client?.authorized_signatory?.split(/\s+/)[0] ?? "team";
  const ref = inv ? `invoice #${inv}` : "the invoice";

  return [
    {
      id: "payment-d3-nudge",
      category: "payment",
      tone: "friendly",
      channel: "email",
      title: "D+3 invoice nudge",
      body: `Hi ${clientFirst}, just a quick follow-up on ${ref} for ${total}. Please let me know if you need anything from my end to process this. Happy to chat if helpful.`,
    },
    {
      id: "payment-d14-formal",
      category: "payment",
      tone: "firm",
      channel: "email",
      title: "D+14 formal notice — UK Late Payment Act",
      body: `Hi ${clientFirst}, ${ref} is now 14 days past submission. Under the Late Payment of Commercial Debts Act 1998, statutory interest of 8% above the Bank of England base rate is now accruing. Please arrange payment at your earliest convenience.`,
    },
    {
      id: "payment-d21-final",
      category: "payment",
      tone: "formal",
      channel: "email",
      title: "D+21 final demand",
      body: `This is a final notice regarding the outstanding ${total} (${ref}). If payment is not received within 7 days, I will engage the dispute resolution process outlined in Section 10 of our Agreement.`,
    },
    {
      id: "silence-h48-soft",
      category: "silence",
      tone: "friendly",
      channel: "whatsapp",
      title: "H+48 soft nudge",
      body: `Hi ${clientFirst}, hope you're well — wanted to make sure my last email landed? No rush, just checking the inbox didn't eat it. 🙂`,
    },
    {
      id: "silence-h72-channel-shift",
      category: "silence",
      tone: "firm",
      channel: "email",
      title: "H+72 channel-shift escalation",
      body: `Hi ${clientFirst}, I haven't heard back in 72 hours. ${ref.charAt(0).toUpperCase() + ref.slice(1)} for ${total} remains outstanding. Please respond by [date] so we can close this out.`,
    },
    {
      id: "scope-change-order",
      category: "scope",
      tone: "friendly",
      channel: "email",
      title: "Out-of-scope request — change order",
      body: `Great idea — that one sits outside our current SOW (${ref}). I can include it as a change order or note it for a follow-up project. Which would you prefer?`,
    },
    {
      id: "scope-deemed-acceptance",
      category: "scope",
      tone: "firm",
      channel: "email",
      title: "Acceptance — deemed approval letter",
      body: `Delivering [deliverable] today. Please provide written feedback within 5 business days. If I don't hear back by [date], I'll treat this as accepted per our agreement.`,
    },
    {
      id: "delivery-handoff",
      category: "delivery",
      tone: "friendly",
      channel: "email",
      title: "Final handoff cover note",
      body: `Hi ${clientFirst}, attached are the final assets. Source files will be released upon receipt of payment per §6.2. ${ref.charAt(0).toUpperCase() + ref.slice(1)} is also attached.`,
    },
    {
      id: "renewal-redline",
      category: "renewal",
      tone: "friendly",
      channel: "email",
      title: "Pre-renewal redline note",
      body: `Hi ${clientFirst} — before we sign the next round, I'd like to suggest a few tweaks to the agreement based on what we learned this engagement. Mostly around payment timing and acceptance criteria. Quick 20-min call?`,
    },
    {
      id: "governance-dispute",
      category: "governance",
      tone: "formal",
      channel: "email",
      title: "Notice of dispute (§10)",
      body: `Pursuant to Section 10 of the Master Services Agreement dated [date], I am providing formal notice of dispute regarding non-payment of ${ref}.`,
    },
    {
      id: "relationship-closeout",
      category: "relationship",
      tone: "friendly",
      channel: "email",
      title: "Goodwill close-out (post-payment)",
      body: `${clientFirst} — payment received, thank you. Source files and IP transfer attached. It's been a pleasure working with the team. I'd be glad to support future engagements.`,
    },
    {
      id: "relationship-testimonial",
      category: "relationship",
      tone: "friendly",
      channel: "email",
      title: "Reference / testimonial request",
      body: `Hi ${clientFirst}, now that we've wrapped, would you be open to writing a short testimonial? Two-three sentences on the working relationship and outcome would mean a lot.`,
    },
  ];
}
