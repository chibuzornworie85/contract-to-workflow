/**
 * User-level preferences stored locally (per browser). Light surface — only
 * preferences that genuinely affect the UI live here. Everything else is
 * either contract-derived or stored under its own feature key.
 *
 * Persisted to `localStorage.fivani-preferences`. In production, swap for an
 * API call against the user's profile.
 */

import type { TabId } from "@/features/workspace/types";
import { TAB_IDS } from "@/features/workspace/types";

export interface Preferences {
  /** Tab to land on when an engagement first loads. */
  defaultTab: TabId | "last";
}

const STORAGE_KEY = "fivani-preferences";
const DEFAULT_PREFS: Preferences = { defaultTab: "last" };
type Listener = () => void;
const listeners = new Set<Listener>();

export function loadPreferences(): Preferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    return {
      defaultTab: isValidDefaultTab(parsed.defaultTab) ? parsed.defaultTab : "last",
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(next: Preferences): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    listeners.forEach((l) => l());
  } catch {
    /* quota exceeded */
  }
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function isValidDefaultTab(v: unknown): v is Preferences["defaultTab"] {
  if (v === "last") return true;
  return typeof v === "string" && (TAB_IDS as readonly string[]).includes(v);
}
