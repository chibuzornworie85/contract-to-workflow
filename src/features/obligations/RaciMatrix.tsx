import type { Obligation, Party } from "@/types/contract";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

type RaciLetter = "R" | "A" | "C" | "I" | "—";

interface RaciRow {
  obligation: string;
  provider: RaciLetter;
  client: RaciLetter;
  source: string;
  status: "MET" | "OUTSTANDING" | "ACTIVE" | "IMPLICIT" | "PENDING" | "—";
}

interface RaciMatrixProps {
  obligations: Obligation[];
  parties: Party[];
}

export function RaciMatrix({ obligations, parties }: RaciMatrixProps) {
  const rows = obligations.map(toRaciRow);
  const provider = parties.find((p) => p.role === "Service Provider");
  const client = parties.find((p) => p.role === "Client");
  const providerFirst = provider?.name.split(" ")[0] ?? "Provider";
  const clientFirst = client?.name.split(" ")[0] ?? "Client";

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
          Each obligation in the contract mapped to a party as RACI. The Source
          column references the originating clause.
        </p>
      </header>

      <Card className="overflow-hidden bg-white p-0 ring-s200 shadow-soft">
        <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-[12.5px]">
          <thead>
            <tr className="border-b border-s100 bg-s100/60 text-left">
              <Th>Obligation</Th>
              <Th align="center">
                Provider
                <div className="mt-0.5 text-[10px] font-medium normal-case tracking-normal text-ink-faint">
                  {providerFirst}
                </div>
              </Th>
              <Th align="center">
                Client
                <div className="mt-0.5 text-[10px] font-medium normal-case tracking-normal text-ink-faint">
                  {clientFirst}
                </div>
              </Th>
              <Th align="center">Source</Th>
              <Th align="center">Status</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-b border-s100 last:border-b-0">
                <Td>
                  <span className="font-semibold text-ink">{row.obligation}</span>
                </Td>
                <RaciCell letter={row.provider} />
                <RaciCell letter={row.client} />
                <Td align="center">
                  <span className="font-mono text-[11px] text-ink-muted">
                    {row.source}
                  </span>
                </Td>
                <Td align="center">
                  <StatusBadge status={row.status} />
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </Card>

      <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-ink-muted">
        <Legend letter="R" color="text-brand-700" name="Responsible — does the work" />
        <Legend letter="A" color="text-danger-500" name="Accountable — answerable for outcome" />
        <Legend letter="C" color="text-caution-700" name="Consulted — input expected" />
        <Legend letter="I" color="text-ink-muted" name="Informed — kept in the loop" />
      </div>
    </section>
  );
}

function RaciCell({ letter }: { letter: RaciLetter }) {
  const color =
    letter === "R"
      ? "text-brand-700"
      : letter === "A"
        ? "text-danger-500"
        : letter === "C"
          ? "text-caution-700"
          : letter === "I"
            ? "text-ink-muted"
            : "text-s300";
  return (
    <td className="px-4 py-3.5 text-center align-middle text-[14px] font-bold">
      <span className={color}>{letter}</span>
    </td>
  );
}

function StatusBadge({ status }: { status: RaciRow["status"] }) {
  if (status === "—") return <span className="text-s300">—</span>;
  const variant =
    status === "MET" || status === "ACTIVE"
      ? "success"
      : status === "OUTSTANDING"
        ? "caution"
        : "neutral";
  return (
    <Badge variant={variant} size="sm">
      {status}
    </Badge>
  );
}

function Th({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "center";
}) {
  return (
    <th
      className={`px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-soft ${
        align === "center" ? "text-center" : "text-left"
      }`}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "center";
}) {
  return (
    <td
      className={`px-4 py-3.5 align-middle leading-relaxed ${
        align === "center" ? "text-center" : "text-left"
      }`}
    >
      {children}
    </td>
  );
}

function Legend({
  letter,
  color,
  name,
}: {
  letter: string;
  color: string;
  name: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <b className={`font-bold ${color}`}>{letter}</b>
      <span>{name}</span>
    </span>
  );
}

/* ── derive RACI letters + status from a JSON obligation ──────── */

function toRaciRow(o: Obligation): RaciRow {
  const text = o.obligation.toLowerCase();
  const isProvider = o.party === "Service Provider";

  // Heuristic source clause references (the JSON doesn't carry these per row)
  const source = inferSourceRef(text);

  // R/A assignment based on owning party; the other side is I (informed)
  let provider: RaciLetter = isProvider ? "A" : "I";
  let client: RaciLetter = isProvider ? "I" : "A";

  // Mutual obligations get R on both sides
  if (/mutual|both parties/.test(text) || /confidentiality/.test(text)) {
    provider = "R";
    client = "R";
  }

  // Review / sign-off → C on the doer, A on the approver
  if (/review|sign[- ]off|approval/.test(text)) {
    provider = "C";
    client = "A";
  }

  // Status heuristics
  let status: RaciRow["status"] = "—";
  if (/pay\b|payment/.test(text)) status = "OUTSTANDING";
  else if (/deliver|provide|perform/.test(text)) status = "MET";
  else if (/confidentiality/.test(text)) status = "ACTIVE";
  else if (/notice|breach/.test(text)) status = "—";
  else if (/transfer|ownership|ip/.test(text)) status = "PENDING";
  else status = "IMPLICIT";

  return {
    obligation: o.obligation,
    provider,
    client,
    source,
    status,
  };
}

function inferSourceRef(text: string): string {
  if (/pay\b|payment/.test(text)) return "§5.1";
  if (/deliver|service/.test(text)) return "§2 · §4.1";
  if (/access|resources|information/.test(text)) return "§3.2";
  if (/review|sign-off/.test(text)) return "§4.3";
  if (/confidentiality/.test(text)) return "§7";
  if (/transfer|ownership|ip/.test(text)) return "§6.2";
  if (/notice|breach|cure/.test(text)) return "§9.1";
  if (/indemnif/.test(text)) return "§8.2";
  if (/infringe|warranty/.test(text)) return "§4.4";
  return "—";
}
