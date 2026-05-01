import type { Party } from "@/types/contract";

/* Legacy helpers kept here so existing components don't have to be touched. */

export function findPartyByRole(
  parties: Party[],
  role: "Client" | "Service Provider",
): Party | undefined {
  return parties.find((p) => p.role === role);
}

export function partyInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((s) => s[0] ?? "")
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/**
 * Backwards-compatible re-export of the contract loader. New code should
 * import from `@/lib/api/contracts` directly so it has access to the full
 * API surface (manifest listing, uploads, etc.).
 */
export { loadContract } from "@/lib/api/contracts";
