import { useEffect, useRef, useState } from "react";
import type { Contract, Milestone } from "@/types/contract";
import { PartiesSection } from "@/features/parties/PartiesSection";
import { ClausesGrid } from "@/features/clauses/ClausesGrid";
import { GovernanceFooter } from "@/features/clauses/GovernanceFooter";
import { FinancialSection } from "@/features/financial/FinancialSection";
import { RaciMatrix } from "@/features/obligations/RaciMatrix";
import { DeliverablesSection } from "@/features/deliverables/DeliverablesSection";
import { EngineFooter } from "@/features/footer/EngineFooter";

interface TocItem {
  id: string;
  label: string;
}

const TOC: TocItem[] = [
  { id: "parties", label: "Parties" },
  { id: "responsibilities", label: "Responsibilities" },
  { id: "deliverables", label: "Deliverables" },
  { id: "financial", label: "Financial" },
  { id: "clauses", label: "Clauses" },
  { id: "governance", label: "Governance" },
];

export function ContractTab({ contract }: { contract: Contract }) {
  const { parties, clauses, financial, obligations } = contract.extraction;
  const timeline = contract.extraction.timeline as { milestones?: Milestone[] } | undefined;
  const scope = contract.extraction.obligations.scope_of_work;
  const scopeBullets = parseScopeBullets(scope?.description ?? "");
  const activeId = useScrollSpy(TOC.map((i) => i.id));

  return (
    <div className="space-y-10">
      <ContractIntro contract={contract} />
      <ContractToc activeId={activeId} />
      <section id="parties" className="scroll-mt-20">
        <PartiesSection parties={parties} />
      </section>
      <section id="responsibilities" className="scroll-mt-20">
        <RaciMatrix obligations={obligations.obligations} parties={parties} />
      </section>
      <section id="deliverables" className="scroll-mt-20">
        <DeliverablesSection
          contract={contract}
          deliverables={obligations.deliverables}
          milestones={timeline?.milestones ?? []}
          scopeBullets={scopeBullets}
        />
      </section>
      <section id="financial" className="scroll-mt-20">
        <FinancialSection contract={contract} />
      </section>
      <section id="clauses" className="scroll-mt-20">
        <ClausesGrid clauses={clauses.clauses} />
      </section>
      <section id="governance" className="scroll-mt-20">
        <GovernanceFooter
          governingLaw={clauses.governing_law}
          jurisdiction={clauses.jurisdiction}
          disputeMethod={clauses.dispute_resolution_method}
          financial={financial}
        />
      </section>
      <EngineFooter contract={contract} />
    </div>
  );
}

/**
 * Sticky horizontal TOC sitting under the Reference intro. Active link is
 * tracked via IntersectionObserver so the chip highlights the section the
 * user is currently reading.
 */
function ContractToc({ activeId }: { activeId: string | null }) {
  return (
    <nav
      aria-label="Reference sections"
      data-print-skip="true"
      className="sticky top-14 z-10 -mx-1 hidden border-b border-s200 bg-canvas/85 px-1 py-2 backdrop-blur md:block"
    >
      <ul className="flex flex-wrap items-center gap-1">
        {TOC.map((i) => {
          const isActive = activeId === i.id;
          return (
            <li key={i.id}>
              <a
                href={`#${i.id}`}
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                  isActive
                    ? "bg-brand-50 text-brand-700"
                    : "text-ink-muted hover:bg-s100 hover:text-ink"
                }`}
              >
                {i.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Tracks which section is most-visible in the viewport and returns its id.
 * Built on IntersectionObserver — no scroll listeners or rAF loops.
 */
function useScrollSpy(ids: string[]): string | null {
  const [activeId, setActiveId] = useState<string | null>(null);
  const visibleRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const visible = visibleRef.current;
    visible.clear();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.set(e.target.id, e.intersectionRatio);
          else visible.delete(e.target.id);
        }
        // Pick the most visible; ties broken by source order.
        let best: string | null = null;
        let bestRatio = 0;
        for (const [id, ratio] of visible) {
          if (ratio > bestRatio) {
            best = id;
            bestRatio = ratio;
          }
        }
        if (best) setActiveId(best);
      },
      { rootMargin: "-72px 0px -60% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [ids]);

  return activeId;
}

function ContractIntro({ contract }: { contract: Contract }) {
  const conf = (contract.confidence as { score?: number } | undefined) ?? {};
  const date = contract.analyzed_at?.slice(0, 10);
  return (
    <header>
      <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
        Contract reference
      </div>
      <h2 className="font-display text-3xl font-bold text-ink">
        What you actually signed.
      </h2>
      <p className="mt-1 max-w-3xl text-[13px] text-ink-soft">
        Extracted facts from the MSA. Parties, money terms, deliverables, clauses,
        obligations.{date && (
          <>
            {" "}Analysed{" "}
            <code className="rounded bg-s100 px-1 py-px font-mono text-[12px]">{date}</code>
          </>
        )}
        {conf.score != null && (
          <>
            {" "}· confidence <b className="font-semibold">{conf.score}/100</b>
          </>
        )}
        .
      </p>
    </header>
  );
}

/** Extract sentences as bullet points from the scope description. */
function parseScopeBullets(desc: string): string[] {
  if (!desc) return [];
  return desc
    .split(/(?<=\.)\s+/)
    .map((s) => s.trim().replace(/\.$/, ""))
    .filter((s) => s.length > 0)
    .slice(0, 4);
}

export default ContractTab;
