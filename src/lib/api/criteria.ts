/**
 * Per-deliverable acceptance-criteria store. Persists to localStorage so
 * users can add / edit / remove criteria during execution and the changes
 * survive reloads. Per-engagement, per-deliverable.
 */

export type CriterionStatus = "DELIVERED" | "OPEN" | "UNFILLED";

export interface CriterionRecord {
  id: string;
  title: string;
  source: string;
  status: CriterionStatus;
  body: string;
}

const STORAGE_KEY = "fivani-criteria";
type Listener = () => void;
const listeners = new Set<Listener>();

interface Store {
  /** key = `${contractId}:${deliverableId}` → CriterionRecord[] */
  [key: string]: CriterionRecord[];
}

function key(contractId: string, deliverableId: string): string {
  return `${contractId}:${deliverableId}`;
}

function read(): Store {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Store;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function write(store: Store): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    listeners.forEach((l) => l());
  } catch {
    /* quota exceeded */
  }
}

export function listCriteria(
  contractId: string,
  deliverableId: string,
): CriterionRecord[] | null {
  const store = read();
  const k = key(contractId, deliverableId);
  return Object.prototype.hasOwnProperty.call(store, k) ? store[k]! : null;
}

export function saveCriteria(
  contractId: string,
  deliverableId: string,
  items: CriterionRecord[],
): void {
  const store = read();
  store[key(contractId, deliverableId)] = items;
  write(store);
}

export function resetCriteria(contractId: string, deliverableId: string): void {
  const store = read();
  delete store[key(contractId, deliverableId)];
  write(store);
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function generateId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2);
}
