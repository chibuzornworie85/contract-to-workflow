/**
 * User-editable email/message templates. Templates start as engine-derived
 * defaults (built from contract data — invoice ref, total, signatory name)
 * and can be edited per-template. Edits are stored as overrides keyed by a
 * stable template id and survive contract reloads.
 *
 * Persisted under `localStorage.fivani-template-overrides`.
 */

import type { Template } from "@/features/playbook/template-types";

const STORAGE_KEY = "fivani-template-overrides";
type Listener = () => void;
const listeners = new Set<Listener>();

interface Store {
  /** key = template id → partial override */
  [id: string]: Partial<Template>;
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

export function getTemplateOverride(id: string): Partial<Template> | null {
  const store = read();
  return Object.prototype.hasOwnProperty.call(store, id) ? store[id]! : null;
}

export function setTemplateOverride(id: string, override: Partial<Template>): void {
  const store = read();
  store[id] = override;
  write(store);
}

export function clearTemplateOverride(id: string): void {
  const store = read();
  delete store[id];
  write(store);
}

export function listTemplateOverrides(): Store {
  return read();
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Apply a stored override (if any) on top of a default Template. */
export function withOverride(template: Template & { id: string }): Template & { id: string; overridden: boolean } {
  const override = getTemplateOverride(template.id);
  if (!override) return { ...template, overridden: false };
  return { ...template, ...override, id: template.id, overridden: true };
}
