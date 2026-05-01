/**
 * Per-engagement payment state — tracks which payment_schedule entries the
 * user has marked as paid in-browser. Stored under
 * `fivani-payments-paid` keyed by `${contract_id}:${payment_id}`.
 *
 * In production, replace the localStorage layer with API calls to whatever
 * service holds payment status (Stripe, QuickBooks, etc. via the integrations
 * layer). The hook surface — `isPaid()`, `markPaid()`, `markUnpaid()`,
 * `subscribe()` — stays the same.
 */

const STORAGE_KEY = "fivani-payments-paid";
type Listener = () => void;
const listeners = new Set<Listener>();

function key(contractId: string, paymentId: string): string {
  return `${contractId}:${paymentId}`;
}

function readSet(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as string[];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function writeSet(set: Set<string>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));
    listeners.forEach((l) => l());
  } catch {
    /* quota exceeded */
  }
}

export function isPaid(contractId: string, paymentId: string): boolean {
  return readSet().has(key(contractId, paymentId));
}

export function markPaid(contractId: string, paymentId: string): void {
  const set = readSet();
  set.add(key(contractId, paymentId));
  writeSet(set);
}

export function markUnpaid(contractId: string, paymentId: string): void {
  const set = readSet();
  set.delete(key(contractId, paymentId));
  writeSet(set);
}

export function listPaidIds(contractId: string): string[] {
  const prefix = `${contractId}:`;
  return [...readSet()]
    .filter((k) => k.startsWith(prefix))
    .map((k) => k.slice(prefix.length));
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
