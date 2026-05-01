import { useEffect, useState } from "react";
import type { Contract } from "@/types/contract";
import { listPaidIds, subscribe } from "@/lib/api/payments";
import { formatMoney } from "@/lib/format";
import { Sparkles } from "lucide-react";

interface EngagementClosedOverlayProps {
  contract: Contract;
}

const SHOWN_KEY = "fivani-engagement-closed-shown";

/**
 * When all payment-schedule entries get marked paid, we briefly overlay a
 * green band across the workspace to celebrate. Persists per-contract so the
 * celebration only fires once per close-out.
 */
export function EngagementClosedOverlay({ contract }: EngagementClosedOverlayProps) {
  const [paidIds, setPaidIds] = useState<Set<string>>(
    () => new Set(listPaidIds(contract.contract_id)),
  );
  useEffect(() => {
    const update = () => setPaidIds(new Set(listPaidIds(contract.contract_id)));
    update();
    return subscribe(update);
  }, [contract.contract_id]);

  const fin = contract.extraction.financial;
  const allPaid =
    fin.payment_schedule.length > 0 &&
    fin.payment_schedule.every((e) => paidIds.has(e.id));
  const totalPaid = fin.payment_schedule.reduce(
    (acc, e) => acc + (paidIds.has(e.id) ? e.amount_numeric : 0),
    0,
  );

  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!allPaid) return;
    if (alreadyShown(contract.contract_id)) return;
    markShown(contract.contract_id);
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 4500);
    return () => clearTimeout(t);
  }, [allPaid, contract.contract_id]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-14 z-50 flex justify-center px-4 motion-reduce:hidden"
    >
      <div className="animate-in slide-in-from-top-4 fade-in duration-300 motion-reduce:animate-none rounded-2xl border border-success-100 bg-gradient-to-r from-success-500 to-success-400 px-6 py-3 text-white shadow-card">
        <div className="flex items-center gap-3">
          <Sparkles className="h-5 w-5 text-white animate-pulse motion-reduce:animate-none" />
          <div>
            <div className="font-display text-[15px] font-bold">
              Engagement closed
            </div>
            <div className="text-[12px] text-white/85">
              {formatMoney(totalPaid, fin.currency)} collected · onward.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function alreadyShown(contractId: string): boolean {
  try {
    const raw = localStorage.getItem(SHOWN_KEY);
    if (!raw) return false;
    const arr = JSON.parse(raw) as string[];
    return Array.isArray(arr) && arr.includes(contractId);
  } catch {
    return false;
  }
}

function markShown(contractId: string): void {
  try {
    const raw = localStorage.getItem(SHOWN_KEY);
    const arr: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    if (!arr.includes(contractId)) {
      arr.push(contractId);
      localStorage.setItem(SHOWN_KEY, JSON.stringify(arr));
    }
  } catch {
    /* */
  }
}

export default EngagementClosedOverlay;
