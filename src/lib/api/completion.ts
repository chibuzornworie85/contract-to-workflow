/**
 * Phase + task completion tracking. Lets users explicitly mark work
 * complete, separate from the date-derived "is this phase past its end_date"
 * heuristic.
 *
 * State is keyed by `${contractId}:phase:${phaseIndex}` and
 * `${contractId}:phase:${phaseIndex}:task:${taskIndex}`. Stored under
 * `localStorage.fivani-completion`. Subscribers re-render on any write.
 */

const STORAGE_KEY = "fivani-completion";
type Listener = () => void;
const listeners = new Set<Listener>();

function phaseKey(contractId: string, phaseIndex: number): string {
  return `${contractId}:phase:${phaseIndex}`;
}

function taskKey(contractId: string, phaseIndex: number, taskIndex: number): string {
  return `${contractId}:phase:${phaseIndex}:task:${taskIndex}`;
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

export function isPhaseComplete(contractId: string, phaseIndex: number): boolean {
  return readSet().has(phaseKey(contractId, phaseIndex));
}

export function isTaskComplete(
  contractId: string,
  phaseIndex: number,
  taskIndex: number,
): boolean {
  return readSet().has(taskKey(contractId, phaseIndex, taskIndex));
}

export function setPhaseComplete(
  contractId: string,
  phaseIndex: number,
  complete: boolean,
): void {
  const set = readSet();
  if (complete) set.add(phaseKey(contractId, phaseIndex));
  else set.delete(phaseKey(contractId, phaseIndex));
  writeSet(set);
}

export function setTaskComplete(
  contractId: string,
  phaseIndex: number,
  taskIndex: number,
  complete: boolean,
): void {
  const set = readSet();
  const k = taskKey(contractId, phaseIndex, taskIndex);
  if (complete) set.add(k);
  else set.delete(k);
  writeSet(set);
}

export function completedTaskCount(contractId: string, phaseIndex: number): number {
  const prefix = `${contractId}:phase:${phaseIndex}:task:`;
  return [...readSet()].filter((k) => k.startsWith(prefix)).length;
}

export function listCompletedTasks(
  contractId: string,
  phaseIndex: number,
): number[] {
  const prefix = `${contractId}:phase:${phaseIndex}:task:`;
  return [...readSet()]
    .filter((k) => k.startsWith(prefix))
    .map((k) => Number(k.slice(prefix.length)))
    .filter((n) => Number.isFinite(n));
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
