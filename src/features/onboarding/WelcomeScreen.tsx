import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Sparkles, Upload, FileText, Plug, Bell } from "lucide-react";

interface WelcomeScreenProps {
  onAddEngagement: () => void;
  /**
   * Optional: load a built-in sample contract (Fivani × Israel UI) so users
   * can poke around before bringing their own JSON.
   */
  onLoadSample?: () => void;
  /** True if the manifest is reachable but empty; false if the fetch failed. */
  manifestEmpty?: boolean;
}

/**
 * Zero-state for the entire app — shown when the manifest is reachable but
 * has no engagements and the user hasn't uploaded any locally. Provides the
 * one obvious next action (drop a contract JSON) plus a sample loader so the
 * app never feels empty on first run.
 */
export function WelcomeScreen({
  onAddEngagement,
  onLoadSample,
  manifestEmpty = true,
}: WelcomeScreenProps) {
  return (
    <main className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-6 py-16">
      <div className="w-full max-w-xl">
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-700">
          <Sparkles className="mr-1 inline h-3 w-3" /> Welcome to Fivani
        </div>
        <h1 className="mt-2 font-display text-4xl font-black leading-tight text-ink">
          Engagements, executed.
        </h1>
        <p className="mt-2 max-w-md text-[14px] leading-relaxed text-ink-soft">
          Fivani turns a signed contract into a living workspace —
          tracking your phases, payments, deliverables, and escalation
          ladder so nothing slips between the signature and the wire.
        </p>

        <Card className="mt-6 bg-white p-6 ring-s200 shadow-card">
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-ink-muted">
            Get started
          </div>
          <h2 className="mt-1.5 font-display text-xl font-bold text-ink">
            Drop in your first contract
          </h2>
          <p className="mt-1 text-[13px] text-ink-soft">
            Fivani consumes the JSON output from the contract analysis engine.
            One file is all you need — the workspace builds itself from there.
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={onAddEngagement} className="gap-1.5">
              <Upload className="h-3.5 w-3.5" /> Upload contract JSON
            </Button>
            {onLoadSample && (
              <Button variant="outline" onClick={onLoadSample} className="gap-1.5">
                <FileText className="h-3.5 w-3.5" /> Try the sample
              </Button>
            )}
          </div>

          {manifestEmpty && (
            <p className="mt-4 text-[11.5px] text-ink-muted">
              Tip — uploads live in this browser only. To share an engagement
              across devices, drop the JSON into the manifest at
              <code className="mx-1 rounded bg-s100 px-1 py-px font-mono text-[11px]">/contracts/index.json</code>.
            </p>
          )}
        </Card>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Hint icon={<FileText className="h-3.5 w-3.5" />} title="Reference">
            Parties, clauses, money terms — extracted and laid out so you can audit them quickly.
          </Hint>
          <Hint icon={<Plug className="h-3.5 w-3.5" />} title="Integrations">
            Connect QuickBooks, Stripe, Slack and 11 more once an engagement is loaded.
          </Hint>
          <Hint icon={<Bell className="h-3.5 w-3.5" />} title="Activity log">
            Every action — paid, sent, signed-off — leaves a trail you can trust.
          </Hint>
        </div>
      </div>
    </main>
  );
}

function Hint({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-s200 bg-white/60 p-3">
      <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-ink-soft">
        {icon}
        {title}
      </div>
      <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">{children}</p>
    </div>
  );
}

export default WelcomeScreen;
