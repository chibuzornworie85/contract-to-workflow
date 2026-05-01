import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Upload } from "lucide-react";
import { uploadContract, type EngagementSummary } from "@/lib/api/contracts";
import { logActivity } from "@/lib/api/activity";
import { toast } from "sonner";

interface AddEngagementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: (summary: EngagementSummary) => void;
}

type State =
  | { status: "idle"; error?: string }
  | { status: "saving" }
  | { status: "saved"; summary: EngagementSummary };

export function AddEngagementDialog({ open, onOpenChange, onAdded }: AddEngagementDialogProps) {
  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });

  function reset() {
    setText("");
    setState({ status: "idle" });
  }

  function handleClose(next: boolean) {
    onOpenChange(next);
    if (!next) setTimeout(reset, 250);
  }

  async function handleFile(file: File) {
    try {
      const t = await file.text();
      setText(t);
    } catch (e) {
      setState({ status: "idle", error: e instanceof Error ? e.message : "Could not read file." });
    }
  }

  function handleSave() {
    setState({ status: "saving" });
    try {
      const parsed = JSON.parse(text);
      const summary = uploadContract(parsed);
      setState({ status: "saved", summary });
      logActivity({
        contractId: summary.id,
        kind: "engagement.uploaded",
        message: `${summary.label} added`,
        detail: summary.outstanding ? `${summary.outstanding} outstanding` : undefined,
      });
      toast.success(`${summary.label} added`, {
        description: "Switching now.",
      });
      onAdded(summary);
      setTimeout(() => handleClose(false), 700);
    } catch (e) {
      setState({
        status: "idle",
        error: e instanceof Error ? e.message : "Invalid JSON.",
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Add an engagement</DialogTitle>
          <DialogDescription>
            Drop or paste a contract analysis JSON (engine v5+) to add it as a
            new engagement. Uploads are stored in your browser only — no server
            round-trip.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <label
            className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-s300 bg-s100/50 px-4 py-6 text-center transition-colors hover:border-brand-500 hover:bg-brand-50/40"
          >
            <Upload className="h-5 w-5 text-ink-muted" />
            <span className="text-[13px] font-semibold text-ink">
              Click to choose a JSON file
            </span>
            <span className="text-[11px] text-ink-muted">
              or paste the JSON directly below
            </span>
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
              }}
            />
          </label>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder='{"engine_version":"5.0.0","contract_id":"…","extraction":{…}}'
            spellCheck={false}
            className="h-40 w-full resize-none rounded-lg border border-s200 bg-white p-3 font-mono text-[11.5px] text-ink shadow-soft outline-none focus:border-brand-500"
          />

          {state.status === "idle" && state.error && (
            <div className="rounded-md border border-danger-100 bg-danger-50 p-2.5 text-[12px] text-danger-500">
              <b className="font-semibold">Couldn't add this contract:</b> {state.error}
            </div>
          )}
          {state.status === "saved" && (
            <div className="rounded-md border border-success-100 bg-success-50 p-2.5 text-[12px] text-success-500">
              <b className="font-semibold">Added.</b> Switching to{" "}
              {state.summary.label}.
            </div>
          )}
        </div>

        <div className="mt-2 flex items-center justify-between gap-3 border-t border-s100 pt-3">
          <div className="text-[11px] text-ink-muted">
            Required fields: <Badge variant="neutral" size="sm">engine_version</Badge>{" "}
            <Badge variant="neutral" size="sm">contract_id</Badge>{" "}
            <Badge variant="neutral" size="sm">extraction.parties</Badge>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => handleClose(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleSave} disabled={!text || state.status === "saving"}>
              {state.status === "saving" ? "Saving…" : "Add engagement"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default AddEngagementDialog;
