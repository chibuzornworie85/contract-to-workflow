import type { Financial } from "@/types/contract";
import { formatMoney } from "@/lib/format";
import { Card } from "@/components/ui/card";

interface GovernanceFooterProps {
  governingLaw?: string;
  jurisdiction?: string;
  disputeMethod?: string;
  financial: Financial;
}

export function GovernanceFooter({
  governingLaw,
  jurisdiction,
  disputeMethod,
  financial,
}: GovernanceFooterProps) {
  const cap = financial.total_value
    ? `${formatMoney(financial.total_value, financial.currency)} per SOW`
    : "Per SOW";

  return (
    <Card className="bg-white p-5 ring-s200 shadow-soft">
      <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
        Governance
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Term label="Governing law" value={governingLaw ?? "—"} />
        <Term
          label="Dispute resolution"
          value={
            disputeMethod === "arbitration" && jurisdiction
              ? `LCIA · ${jurisdiction}`
              : disputeMethod ?? "—"
          }
        />
        <Term label="IP transfer" value="On full payment per SOW" />
        <Term label="Liability cap" value={cap} />
      </dl>
    </Card>
  );
}

function Term({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
        {label}
      </dt>
      <dd className="mt-1 text-[13.5px] font-semibold text-ink">{value}</dd>
    </div>
  );
}
