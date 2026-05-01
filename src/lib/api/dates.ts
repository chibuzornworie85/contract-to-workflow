/**
 * Per-contract date overrides.
 *
 * Engine output is read-only data, but users sometimes need to update dates
 * during execution (delivery slipped, deliverable rescheduled, payment moved).
 * This store records overrides keyed by `${contractId}:${path}` and applies
 * them to a deep clone of the contract via {@link applyOverrides}.
 *
 * `path` is a dot-delimited reference into the Contract shape, e.g.:
 *   - `extraction.timeline.start_date`
 *   - `extraction.timeline.milestones.0.date`
 *   - `extraction.obligations.deliverables.0.due_date`
 *   - `extraction.financial.payment_schedule.2.due_date`
 *   - `workflow.phases.1.end_date`
 *
 * Persisted under `localStorage.fivani-date-overrides`. Subscribers re-render
 * on any write so the hero D+ count, ladder anchor, Gantt bars, etc. all
 * update reactively.
 */

import type { Contract } from "@/types/contract";

const STORAGE_KEY = "fivani-date-overrides";
type Listener = () => void;
const listeners = new Set<Listener>();

interface Store {
  /** key = `${contractId}:${path}` → ISO date or empty string for cleared. */
  [key: string]: string;
}

function key(contractId: string, path: string): string {
  return `${contractId}:${path}`;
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

export function getOverride(contractId: string, path: string): string | null {
  const store = read();
  const k = key(contractId, path);
  return Object.prototype.hasOwnProperty.call(store, k) ? store[k]! : null;
}

export function setOverride(contractId: string, path: string, value: string): void {
  const store = read();
  store[key(contractId, path)] = value;
  write(store);
}

export function clearOverride(contractId: string, path: string): void {
  const store = read();
  delete store[key(contractId, path)];
  write(store);
}

export function listOverrides(contractId: string): Record<string, string> {
  const store = read();
  const prefix = `${contractId}:`;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(store)) {
    if (k.startsWith(prefix)) out[k.slice(prefix.length)] = v;
  }
  return out;
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/* ── apply overrides to a Contract ──────────────────────────── */

/**
 * Returns a deep-cloned copy of `contract` with each `path` set to its
 * override value. If no overrides exist the original reference is returned
 * (cheap no-op).
 */
export function applyOverrides(
  contract: Contract,
  overrides: Record<string, string>,
): Contract {
  const keys = Object.keys(overrides);
  if (keys.length === 0) return contract;
  const next = deepClone(contract);
  for (const path of keys) {
    setPath(next, path.split("."), overrides[path]!);
  }
  return next;
}

function deepClone<T>(obj: T): T {
  if (typeof structuredClone === "function") {
    return structuredClone(obj);
  }
  return JSON.parse(JSON.stringify(obj));
}

function setPath(
  obj: Record<string, unknown> | unknown[],
  parts: string[],
  value: string,
): void {
  let cursor: Record<string, unknown> | unknown[] = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const raw = parts[i]!;
    const idx = /^\d+$/.test(raw) ? Number(raw) : raw;
    const next =
      typeof idx === "number"
        ? (cursor as unknown[])[idx]
        : (cursor as Record<string, unknown>)[idx];
    if (next == null) return;
    cursor = next as Record<string, unknown> | unknown[];
  }
  const lastRaw = parts[parts.length - 1]!;
  const lastIdx = /^\d+$/.test(lastRaw) ? Number(lastRaw) : lastRaw;
  if (typeof lastIdx === "number") {
    (cursor as unknown[])[lastIdx] = value || null;
  } else {
    (cursor as Record<string, unknown>)[lastIdx] = value || null;
  }
}
