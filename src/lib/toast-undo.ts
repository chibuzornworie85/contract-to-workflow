import { toast } from "sonner";

/**
 * Convenience wrapper: success toast with an Undo action.
 *
 *   toastWithUndo({
 *     message: "Marked as paid",
 *     description: "Invoice #040307",
 *     undo: () => markUnpaid(...),
 *   });
 */
export function toastWithUndo(args: {
  message: string;
  description?: string;
  undo: () => void;
  duration?: number;
}): void {
  toast.success(args.message, {
    description: args.description,
    duration: args.duration ?? 6000,
    action: {
      label: "Undo",
      onClick: () => args.undo(),
    },
  });
}
