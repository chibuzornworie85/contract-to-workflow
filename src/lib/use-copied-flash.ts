import { useCallback, useRef, useState } from "react";

/**
 * Tracks a transient "just copied" state for inline button feedback.
 * Returns `[copied, flash]`: `flash()` flips `copied` to true and clears it
 * after `durationMs`. Re-flashing while still active resets the timer.
 *
 *   const [copied, flash] = useCopiedFlash(1500);
 *   <button onClick={() => { copy(text); flash(); }}>
 *     {copied ? "Copied ✓" : "Copy"}
 *   </button>
 */
export function useCopiedFlash(durationMs = 1500): [boolean, () => void] {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  const flash = useCallback(() => {
    setCopied(true);
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, durationMs);
  }, [durationMs]);

  return [copied, flash];
}
