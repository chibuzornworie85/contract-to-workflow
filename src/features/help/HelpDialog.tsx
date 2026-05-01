import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const SHORTCUTS = [
  { label: "Now (action plan)", keys: ["1"] },
  { label: "Timeline", keys: ["2"] },
  { label: "Playbook", keys: ["3"] },
  { label: "Reference (contract)", keys: ["4"] },
  { label: "Search", keys: ["⌘", "K"] },
  { label: "Print / Save PDF", keys: ["P"] },
  { label: "This help", keys: ["?"] },
  { label: "Close", keys: ["Esc"] },
];

interface HelpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Controlled. The `?` keyboard listener lives in App so this component can
 * be lazy-loaded — it only mounts (and pulls in its bundle) when the user
 * actually opens it.
 */
export function HelpDialog({ open, onOpenChange }: HelpDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            Keyboard shortcuts
          </DialogTitle>
          <DialogDescription>
            Move through the workspace without lifting your hand off the keyboard.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-1.5">
          {SHORTCUTS.map((s) => (
            <li
              key={s.label}
              className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-s100"
            >
              <span className="text-[13px] text-ink-soft">{s.label}</span>
              <span className="flex items-center gap-1">
                {s.keys.map((k, i) => (
                  <kbd
                    key={i}
                    className="rounded border border-s200 bg-s100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink-soft"
                  >
                    {k}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

export default HelpDialog;
