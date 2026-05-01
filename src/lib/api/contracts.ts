import type { Contract } from "@/types/contract";

/**
 * Production-grade API client for engagement data.
 *
 * The default backend is the static `public/contracts/` folder, addressed via
 * `VITE_CONTRACTS_BASE_URL` (default `/contracts`). When a real REST API is
 * available, point that env var at it and (optionally) the manifest URL via
 * `VITE_MANIFEST_URL`. Both `listEngagements()` and `loadContract()` keep
 * their signatures, so the swap is transparent to consumers.
 *
 * User-uploaded contracts are persisted in `localStorage` under
 * `fivani-uploaded-contracts` and merged with the static manifest. Uploads
 * are synthetic (no server round-trip) — useful for trying the UI against
 * arbitrary engine output without redeploying.
 */

const BASE_URL =
  (import.meta.env.VITE_CONTRACTS_BASE_URL as string | undefined)?.replace(/\/$/, "") ??
  "/contracts";
const MANIFEST_URL =
  (import.meta.env.VITE_MANIFEST_URL as string | undefined) ?? `${BASE_URL}/index.json`;

const UPLOADS_KEY = "fivani-uploaded-contracts";

export type EngagementStatus = "active" | "completed" | "archived" | (string & {});

export interface EngagementSummary {
  id: string;
  label: string;
  client?: string;
  provider?: string;
  status: EngagementStatus;
  phase?: string;
  outstanding?: string;
  lastUpdated?: string;
  contractUrl?: string;
  /** True when the contract was uploaded in-browser (not in the static manifest). */
  uploaded?: boolean;
}

export interface Manifest {
  version: number;
  contracts: EngagementSummary[];
}

interface UploadedRecord {
  summary: EngagementSummary;
  contract: Contract;
}

/** Reads the static manifest and merges in any localStorage-uploaded contracts. */
export async function listEngagements(signal?: AbortSignal): Promise<EngagementSummary[]> {
  const res = await fetch(MANIFEST_URL, { signal });
  if (!res.ok) {
    throw new Error(`Failed to load manifest (${res.status} ${res.statusText})`);
  }
  const manifest = (await res.json()) as Manifest;
  const uploaded = readUploads().map((u) => ({ ...u.summary, uploaded: true as const }));
  return [...manifest.contracts, ...uploaded];
}

/** Loads a single engagement by id. Checks uploads first, then falls back to the API. */
export async function loadContract(id: string, signal?: AbortSignal): Promise<Contract> {
  const uploaded = readUploads().find((u) => u.summary.id === id);
  if (uploaded) return uploaded.contract;

  // Fall back to the static / API endpoint
  const url = `${BASE_URL}/${encodeURIComponent(id)}.json`;
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`Failed to load contract "${id}" (${res.status} ${res.statusText})`);
  }
  return (await res.json()) as Contract;
}

/** Saves a user-uploaded contract to localStorage and returns its summary. */
export function uploadContract(raw: unknown): EngagementSummary {
  const contract = validateContract(raw);
  const summary = summariseContract(contract);
  const existing = readUploads();
  const next = [...existing.filter((u) => u.summary.id !== summary.id), { summary, contract }];
  writeUploads(next);
  return { ...summary, uploaded: true };
}

/** Removes an uploaded contract by id. Returns true if it existed. */
export function removeUpload(id: string): boolean {
  const existing = readUploads();
  const next = existing.filter((u) => u.summary.id !== id);
  if (next.length === existing.length) return false;
  writeUploads(next);
  return true;
}

/* ── validation + transformation ─────────────────────────────── */

function validateContract(raw: unknown): Contract {
  if (!raw || typeof raw !== "object") {
    throw new Error("Contract must be a JSON object.");
  }
  const c = raw as Partial<Contract>;
  if (!c.engine_version || !c.contract_id) {
    throw new Error(
      "Not a valid engine output — missing required fields `engine_version` and/or `contract_id`.",
    );
  }
  if (!c.extraction || typeof c.extraction !== "object") {
    throw new Error("Engine output is missing the `extraction` section.");
  }
  if (!Array.isArray((c.extraction as { parties?: unknown[] }).parties)) {
    throw new Error("`extraction.parties` must be an array.");
  }
  return raw as Contract;
}

function summariseContract(contract: Contract): EngagementSummary {
  const parties = contract.extraction.parties ?? [];
  const client = parties.find((p) => p.role === "Client")?.name ?? "Unknown client";
  const provider = parties.find((p) => p.role === "Service Provider")?.name ?? "Unknown provider";
  const total = contract.extraction.financial?.total_value;
  const currency = contract.extraction.financial?.currency;
  const outstanding =
    total != null
      ? `${currency === "NGN" ? "₦" : currency === "GBP" ? "£" : currency === "USD" ? "$" : ""}${total.toLocaleString()}`
      : undefined;

  return {
    id: contract.contract_id,
    label: `${client.split(" ")[0]} × ${provider.split(" ")[0]}`,
    client,
    provider,
    status: "active",
    phase: undefined,
    outstanding,
    lastUpdated: contract.analyzed_at,
  };
}

function readUploads(): UploadedRecord[] {
  try {
    const raw = localStorage.getItem(UPLOADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as UploadedRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeUploads(uploads: UploadedRecord[]): void {
  try {
    localStorage.setItem(UPLOADS_KEY, JSON.stringify(uploads));
  } catch {
    /* quota exceeded or storage disabled */
  }
}
