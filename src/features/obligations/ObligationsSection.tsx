import type { Obligation } from "@/types/contract";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

interface ObligationsSectionProps {
  obligations: Obligation[];
}

export function ObligationsSection({ obligations }: ObligationsSectionProps) {
  const counts = {
    Client: obligations.filter((o) => o.party === "Client").length,
    "Service Provider": obligations.filter((o) => o.party === "Service Provider").length,
  };

  return (
    <section className="space-y-3">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Roles &amp; Obligations
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          Who's responsible for what
        </h3>
        <p className="mt-1 max-w-2xl text-[13px] text-ink-soft">
          {obligations.length} obligation{obligations.length === 1 ? "" : "s"}{" "}
          extracted from the contract — {counts["Service Provider"]} on the
          provider, {counts.Client} on the client.
        </p>
      </header>

      <Card className="overflow-hidden bg-white p-0 ring-s200 shadow-soft">
        <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-[13px]">
          <thead>
            <tr className="border-b border-s100 bg-s100/60">
              <Th>Party</Th>
              <Th>Obligation</Th>
              <Th>Deadline</Th>
              <Th>If breached</Th>
            </tr>
          </thead>
          <tbody>
            {obligations.map((o, i) => (
              <tr
                key={i}
                className="border-b border-s100 last:border-b-0 align-top"
              >
                <Td>
                  <Badge
                    variant={o.party === "Client" ? "brand" : "caution"}
                    size="sm"
                  >
                    {o.party === "Client" ? "Client" : "Provider"}
                  </Badge>
                </Td>
                <Td>
                  <span className="text-ink">{o.obligation}</span>
                </Td>
                <Td>
                  <span className="text-ink-muted">
                    {o.deadline ? formatDate(o.deadline) : "Ongoing"}
                  </span>
                </Td>
                <Td>
                  <span className="text-ink-muted">{o.consequences ?? "—"}</span>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </Card>
    </section>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return (
    <th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-[0.16em] text-ink-soft">
      {children}
    </th>
  );
}

function Td({ children }: { children: React.ReactNode }) {
  return <td className="px-4 py-3.5 text-[12.5px] leading-relaxed">{children}</td>;
}
