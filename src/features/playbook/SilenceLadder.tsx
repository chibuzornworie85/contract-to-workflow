import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

interface SilenceStep {
  when: string;
  title: string;
  body: string;
  status: "sent" | "now" | "ahead";
}

const STEPS: SilenceStep[] = [
  {
    when: "Day 0",
    title: "Last contact attempt",
    body: "D+14 formal notice sent (May 1).",
    status: "sent",
  },
  {
    when: "H+48",
    title: "Soft nudge",
    body: 'Short, friendly. "Hi Norman, just want to make sure my last note landed?"',
    status: "now",
  },
  {
    when: "H+72",
    title: "Channel shift",
    body: "Same message via WhatsApp + LinkedIn DM. Confirms reach.",
    status: "ahead",
  },
  {
    when: "Day 7",
    title: "Recorded call request",
    body: "Formal meeting invite, 15-min slot, agenda attached.",
    status: "ahead",
  },
  {
    when: "Day 14",
    title: "Notice of dispute",
    body: "Invoke §10 dispute resolution. Cc legal counsel.",
    status: "ahead",
  },
  {
    when: "Day 21",
    title: "Withdrawal of cooperation",
    body: "Formally cease all goodwill (informal Q&A, future quotes).",
    status: "ahead",
  },
];

/**
 * Separate from PaymentLadder — escalates when the client goes silent
 * (no response to outreach) rather than when payment is overdue.
 */
export function SilenceLadder() {
  return (
    <section className="space-y-3">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          When the room goes quiet
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          Silence escalation ladder
        </h3>
        <p className="mt-1 max-w-2xl text-[13px] text-ink-soft">
          A separate track for when the client simply stops responding —
          distinct from the payment ladder. Each step ratchets up urgency
          without burning the relationship.
        </p>
      </header>

      <Card className="overflow-hidden bg-white p-0 ring-s200 shadow-soft">
        <ol>
          {STEPS.map((step, i) => (
            <li
              key={i}
              className={`flex items-start gap-4 px-5 py-3.5 ${
                i > 0 ? "border-t border-s100" : ""
              } ${step.status === "now" ? "bg-caution-50" : ""}`}
            >
              <div className="w-16 flex-none">
                <div
                  className={`text-[12px] font-bold ${
                    step.status === "now"
                      ? "text-caution-700"
                      : step.status === "sent"
                        ? "text-success-500"
                        : "text-ink-faint"
                  }`}
                >
                  {step.when}
                </div>
              </div>
              <div className="flex-1 text-[13px] leading-relaxed text-ink-soft">
                <b className="font-semibold text-ink">{step.title}</b>{" "}
                <span className="text-ink-muted">— {step.body}</span>
              </div>
              <StatusBadge status={step.status} />
            </li>
          ))}
        </ol>
      </Card>
    </section>
  );
}

function StatusBadge({ status }: { status: SilenceStep["status"] }) {
  if (status === "sent") return <Badge variant="success" size="sm">Sent</Badge>;
  if (status === "now") return <Badge variant="cautionStrong" size="sm">Now</Badge>;
  return <Badge variant="neutral" size="sm">Ahead</Badge>;
}
