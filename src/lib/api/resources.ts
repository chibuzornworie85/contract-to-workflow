/**
 * Per-engagement resource checklist state. Tracks which `resource_requirements`
 * strings the user has marked as ready/secured. Stored under
 * `localStorage.fivani-resources-secured`, keyed by `${contractId}:${index}`.
 */

const STORAGE_KEY = "fivani-resources-secured";
type Listener = () => void;
const listeners = new Set<Listener>();

function key(contractId: string, index: number): string {
  return `${contractId}:${index}`;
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

export function isResourceSecured(contractId: string, index: number): boolean {
  return readSet().has(key(contractId, index));
}

export function setResourceSecured(
  contractId: string,
  index: number,
  secured: boolean,
): void {
  const set = readSet();
  if (secured) set.add(key(contractId, index));
  else set.delete(key(contractId, index));
  writeSet(set);
}

export function securedCount(contractId: string, total: number): number {
  let n = 0;
  for (let i = 0; i < total; i++) {
    if (isResourceSecured(contractId, i)) n++;
  }
  return n;
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
