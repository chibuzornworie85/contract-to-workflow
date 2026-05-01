/**
 * In-browser activity log. Every state-changing action in the app pushes
 * an entry here so users have a persistent history of what changed (the
 * loop closure that toasts alone don't provide).
 *
 * Persisted to `localStorage` under `fivani-activity` (per-engagement,
 * keyed by contractId). Subscribers re-render on any write.
 */

export type ActivityKind =
  | "payment.paid"
  | "payment.unpaid"
  | "payment.reminder.sent"
  | "integration.connected"
  | "integration.disconnected"
  | "engagement.uploaded"
  | "deliverable.signoff.sent"
  | "criteria.added"
  | "criteria.updated"
  | "criteria.removed"
  | "template.copied"
  | "template.sent"
  | "tour.completed"
  | "generic";

export interface ActivityEntry {
  id: string;
  contractId: string | null;
  kind: ActivityKind;
  message: string;
  detail?: string;
  /** ISO timestamp. */
  at: string;
}

const STORAGE_KEY = "fivani-activity";
const MAX_ENTRIES = 100;
type Listener = () => void;
const listeners = new Set<Listener>();

function read(): ActivityEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ActivityEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(entries: ActivityEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)));
    listeners.forEach((l) => l());
  } catch {
    /* quota exceeded */
  }
}

export function logActivity(input: Omit<ActivityEntry, "id" | "at">): ActivityEntry {
  const entry: ActivityEntry = {
    ...input,
    id: cryptoIdSafe(),
    at: new Date().toISOString(),
  };
  const next = [entry, ...read()];
  write(next);
  return entry;
}

export function listActivity(contractId?: string | null): ActivityEntry[] {
  const all = read();
  if (!contractId) return all;
  return all.filter((e) => e.contractId === contractId || e.contractId == null);
}

export function unreadCount(since: number): number {
  // Treat any entry newer than `since` (epoch ms) as unread.
  return read().filter((e) => new Date(e.at).getTime() > since).length;
}

export function clearActivity(): void {
  write([]);
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function cryptoIdSafe(): string {
  // `crypto.randomUUID` exists in modern browsers; fallback for SSR/older.
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}
