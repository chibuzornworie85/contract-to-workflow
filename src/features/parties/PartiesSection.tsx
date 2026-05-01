import type { Party } from "@/types/contract";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

interface PartiesSectionProps {
  parties: Party[];
}

export function PartiesSection({ parties }: PartiesSectionProps) {
  const client = parties.find((p) => p.role === "Client");
  const provider = parties.find((p) => p.role === "Service Provider");

  return (
    <section className="space-y-3">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Parties
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          Two parties to this agreement
        </h3>
      </header>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {client && <PartyCard role="Client" party={client} />}
        {provider && <PartyCard role="Provider" party={provider} />}
      </div>
    </section>
  );
}

function PartyCard({ role, party }: { role: "Client" | "Provider"; party: Party }) {
  const cap = party.entity_type
    ? party.entity_type[0].toUpperCase() + party.entity_type.slice(1)
    : "";
  const lines: (string | null)[] = [
    cap || null,
    role === "Client"
      ? party.authorized_signatory
        ? `Signatory: ${party.authorized_signatory}`
        : null
      : "Product Designer",
    party.address,
  ];
  const meta = lines.filter(Boolean).join(" · ");

  return (
    <Card className="bg-white p-5 ring-s200 shadow-soft">
      <div className="flex items-start gap-3">
        <Badge variant={role === "Client" ? "brand" : "caution"} size="sm">
          {role}
        </Badge>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="text-[15px] font-semibold text-ink">{party.name}</div>
          <div className="text-[12px] text-ink-muted">{meta}</div>
          {(party.email || party.phone) && (
            <div className="text-[12px] text-ink-muted">
              {party.email && (
                <span className="font-mono text-[11px]">{party.email}</span>
              )}
              {party.email && party.phone && <span> · </span>}
              {party.phone && <span>{party.phone}</span>}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
