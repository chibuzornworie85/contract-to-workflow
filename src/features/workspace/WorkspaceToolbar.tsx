import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Check, FileText, HelpCircle, Printer, Share2 } from "lucide-react";
import { toast } from "sonner";
import { useCopiedFlash } from "@/lib/use-copied-flash";

/**
 * Slim button row that sits to the right of the tab list.
 * Share copies the page URL; Print opens a menu (Full vs 1-page summary);
 * Help dispatches "?" so HelpDialog opens.
 */
export function WorkspaceToolbar() {
  const [shareCopied, flashShareCopied] = useCopiedFlash(1500);
  void shareCopied; // referenced inside the JSX below

  function handleShare() {
    const url = window.location.href;
    void navigator.clipboard.writeText(url).then(
      () => {
        flashShareCopied();
        toast.success("Workspace URL copied", { description: url, duration: 2500 });
      },
      () => {
        toast.error("Couldn't copy URL", { description: "Clipboard access denied." });
      },
    );
  }

  /** Snapshot the engagement title + breadcrumb context onto <body>
   * so the print stylesheet can render them in the memo header/footer. */
  function applyPrintMeta() {
    const crumb = document.querySelector('nav[aria-label="Breadcrumb"]');
    const heroTitle = document.querySelector('section h1[data-tour="hero-number"]');
    const titleText = (
      crumb?.querySelector('[aria-current="page"]')?.textContent ??
      heroTitle?.textContent ??
      "Engagement"
    ).trim();
    const dateStamp = new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    document.body.setAttribute("data-print-title", titleText);
    document.body.setAttribute(
      "data-print-meta",
      `Printed ${dateStamp} · ${window.location.host}`,
    );
    document.body.setAttribute("data-print-engagement", titleText);
  }

  function clearPrintMeta() {
    document.body.removeAttribute("data-print-title");
    document.body.removeAttribute("data-print-meta");
    document.body.removeAttribute("data-print-engagement");
  }

  function printFull() {
    document.body.removeAttribute("data-print-mode");
    applyPrintMeta();
    setTimeout(() => {
      window.print();
      setTimeout(clearPrintMeta, 400);
    }, 50);
  }

  function printSummary() {
    // Tag the active panel as the only one to keep, then print
    const active = document.querySelector('[role="tabpanel"][data-state="active"]');
    if (active) active.setAttribute("data-print-keep", "true");
    document.body.setAttribute("data-print-mode", "summary");
    applyPrintMeta();
    setTimeout(() => {
      window.print();
      // Clean up after print
      setTimeout(() => {
        document.body.removeAttribute("data-print-mode");
        if (active) active.removeAttribute("data-print-keep");
        clearPrintMeta();
      }, 400);
    }, 50);
  }

  return (
    <div className="flex items-center gap-1">
      <ToolButton
        title="Share this workspace"
        onClick={handleShare}
        flashed={shareCopied}
      >
        {shareCopied ? (
          <>
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
            Copied
          </>
        ) : (
          <>
            <Share2 className="h-3.5 w-3.5" />
            Share
          </>
        )}
      </ToolButton>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            title="Print or save as PDF"
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-semibold text-ink-soft transition-colors hover:bg-s100 hover:text-ink"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
            <kbd className="rounded border border-s200 bg-s100 px-1 py-px font-mono text-[10px] font-medium text-ink-faint">
              P
            </kbd>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="px-3 py-2 text-[10px] uppercase tracking-wider text-ink-faint">
            Print mode
          </DropdownMenuLabel>
          <DropdownMenuItem onSelect={printFull}>
            <Printer className="h-3.5 w-3.5" />
            <div className="flex-1">
              <div className="text-[12.5px] font-semibold">Full workspace</div>
              <div className="text-[10.5px] text-ink-muted">All four tabs, multi-page</div>
            </div>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={printSummary}>
            <FileText className="h-3.5 w-3.5" />
            <div className="flex-1">
              <div className="text-[12.5px] font-semibold">1-page summary</div>
              <div className="text-[10.5px] text-ink-muted">Just the active tab</div>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ToolButton
        title="Keyboard shortcuts"
        onClick={() => {
          document.dispatchEvent(new KeyboardEvent("keydown", { key: "?" }));
        }}
        kbd="?"
        iconOnly
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </ToolButton>
    </div>
  );
}

function ToolButton({
  title,
  onClick,
  kbd,
  iconOnly,
  flashed,
  children,
}: {
  title: string;
  onClick: () => void;
  kbd?: string;
  iconOnly?: boolean;
  /** Tints the button success-green for a brief moment after a copy. */
  flashed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
        flashed
          ? "bg-success-50 text-success-500"
          : "text-ink-soft hover:bg-s100 hover:text-ink"
      }`}
    >
      {children}
      {kbd && !iconOnly && (
        <kbd className="rounded border border-s200 bg-s100 px-1 py-px font-mono text-[10px] font-medium text-ink-faint">
          {kbd}
        </kbd>
      )}
    </button>
  );
}
