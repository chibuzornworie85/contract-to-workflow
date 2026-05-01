import { useEffect, useMemo, useState } from "react";
import type { Contract } from "@/types/contract";
import {
  applyOverrides,
  listOverrides,
  subscribe,
} from "@/lib/api/dates";

/**
 * Returns a Contract with any user date overrides applied. Re-renders any
 * subscribing component whenever an override is added / changed / cleared,
 * so the entire app (hero D+ chip, payment ladder, Gantt, milestones, etc.)
 * stays consistent.
 */
export function useEffectiveContract(contract: Contract): Contract {
  const [overrides, setOverridesState] = useState<Record<string, string>>(
    () => listOverrides(contract.contract_id),
  );

  useEffect(() => {
    const refresh = () => setOverridesState(listOverrides(contract.contract_id));
    refresh();
    return subscribe(refresh);
  }, [contract.contract_id]);

  return useMemo(
    () => applyOverrides(contract, overrides),
    [contract, overrides],
  );
}
