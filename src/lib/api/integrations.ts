/**
 * Integrations registry + connection state.
 *
 * Connection state lives in `localStorage` under `fivani-integrations`. In a
 * production deployment, swap `connect()` and `disconnect()` for OAuth flows
 * against your auth backend. The registry shape (`IntegrationDef`) and the
 * connection record (`IntegrationConnection`) are what the rest of the app
 * consumes — keep those stable when the backend lands.
 */

export type IntegrationCategory =
  | "email"
  | "payment"
  | "comms"
  | "calendar"
  | "docs"
  | "crm"
  | "project";

export interface IntegrationDef {
  id: string;
  name: string;
  category: IntegrationCategory;
  description: string;
  /** Lucide icon name OR a literal (single-character) brand glyph. */
  icon: string;
  /** Hex or token-ish accent color used on the card. */
  accent: string;
  scopes: string[];
}

export interface IntegrationConnection {
  id: string;
  /** ISO timestamp the user clicked Connect. */
  connectedAt: string;
  /** The account/email/handle the integration was connected as. */
  account?: string;
}

const STORAGE_KEY = "fivani-integrations";

/** Static catalog of integrations the app knows how to render. */
export const INTEGRATIONS: IntegrationDef[] = [
  {
    id: "gmail",
    name: "Gmail",
    category: "email",
    description: "Send reminders, formal notices, and templated messages from your inbox.",
    icon: "M",
    accent: "#ea4335",
    scopes: ["send", "read drafts"],
  },
  {
    id: "outlook",
    name: "Outlook",
    category: "email",
    description: "Microsoft 365 mailbox for sending and tracking contract correspondence.",
    icon: "O",
    accent: "#0078d4",
    scopes: ["send", "read drafts"],
  },
  {
    id: "google-calendar",
    name: "Google Calendar",
    category: "calendar",
    description: "Auto-create reminders for D+7 / D+14 / D+21 escalation steps.",
    icon: "📅",
    accent: "#4285f4",
    scopes: ["events.write"],
  },
  {
    id: "outlook-calendar",
    name: "Outlook Calendar",
    category: "calendar",
    description: "Schedule follow-ups on Microsoft 365 calendars.",
    icon: "📆",
    accent: "#0078d4",
    scopes: ["events.write"],
  },
  {
    id: "quickbooks",
    name: "QuickBooks",
    category: "payment",
    description: "Two-way sync invoices and payment status with QuickBooks Online.",
    icon: "Q",
    accent: "#2ca01c",
    scopes: ["invoices.read", "invoices.write"],
  },
  {
    id: "stripe",
    name: "Stripe",
    category: "payment",
    description: "Issue invoices and track payment events in real time.",
    icon: "S",
    accent: "#635bff",
    scopes: ["invoices.write", "payments.read"],
  },
  {
    id: "wise",
    name: "Wise",
    category: "payment",
    description: "International payments and currency conversion.",
    icon: "W",
    accent: "#37517e",
    scopes: ["transfers.read"],
  },
  {
    id: "whatsapp",
    name: "WhatsApp Business",
    category: "comms",
    description: "Channel-shift escalation messages to WhatsApp when email goes silent.",
    icon: "💬",
    accent: "#25d366",
    scopes: ["messages.send"],
  },
  {
    id: "slack",
    name: "Slack",
    category: "comms",
    description: "Notify a channel when a payment lands or a deadline approaches.",
    icon: "#",
    accent: "#4a154b",
    scopes: ["chat.write"],
  },
  {
    id: "google-drive",
    name: "Google Drive",
    category: "docs",
    description: "Pull contract source files and store handoff bundles.",
    icon: "▲",
    accent: "#1fa463",
    scopes: ["files.read", "files.create"],
  },
  {
    id: "notion",
    name: "Notion",
    category: "docs",
    description: "Sync engagement summaries to a Notion workspace.",
    icon: "N",
    accent: "#000000",
    scopes: ["pages.write"],
  },
  {
    id: "hubspot",
    name: "HubSpot",
    category: "crm",
    description: "Push engagement updates and contact info to your HubSpot CRM.",
    icon: "H",
    accent: "#ff7a59",
    scopes: ["contacts.write", "deals.write"],
  },
  {
    id: "github",
    name: "GitHub",
    category: "project",
    description: "Link deliverables to a GitHub repo or project board.",
    icon: "G",
    accent: "#181717",
    scopes: ["repo.read"],
  },
  {
    id: "linear",
    name: "Linear",
    category: "project",
    description: "Push each phase as a Linear cycle, each task as an issue.",
    icon: "L",
    accent: "#5e6ad2",
    scopes: ["issues.write"],
  },
  {
    id: "asana",
    name: "Asana",
    category: "project",
    description: "Create a project section per phase, a task per workflow task.",
    icon: "A",
    accent: "#f06a6a",
    scopes: ["projects.write", "tasks.write"],
  },
  {
    id: "trello",
    name: "Trello",
    category: "project",
    description: "One list per phase, one card per task with assignee and duration.",
    icon: "T",
    accent: "#0079bf",
    scopes: ["boards.write", "cards.write"],
  },
  {
    id: "clickup",
    name: "ClickUp",
    category: "project",
    description: "Push the engagement as a ClickUp List with phases as folders.",
    icon: "C",
    accent: "#7b68ee",
    scopes: ["tasks.write"],
  },
  {
    id: "jira",
    name: "Jira",
    category: "project",
    description: "Create epics for phases and stories for tasks in your Jira project.",
    icon: "J",
    accent: "#0052cc",
    scopes: ["issues.write"],
  },
  {
    id: "monday",
    name: "Monday.com",
    category: "project",
    description: "Push phases as groups and tasks as items on a Monday board.",
    icon: "M",
    accent: "#ff3d57",
    scopes: ["boards.write"],
  },
];

export const CATEGORY_LABEL: Record<IntegrationCategory, string> = {
  email: "Email",
  payment: "Payments",
  comms: "Communications",
  calendar: "Calendars",
  docs: "Documents",
  crm: "CRM",
  project: "Project tracking",
};

export const CATEGORY_ORDER: IntegrationCategory[] = [
  "email",
  "payment",
  "comms",
  "calendar",
  "docs",
  "crm",
  "project",
];

/* ── connection state ────────────────────────────────────────── */

export function listConnections(): IntegrationConnection[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as IntegrationConnection[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function isConnected(id: string): boolean {
  return listConnections().some((c) => c.id === id);
}

export function connect(id: string, account?: string): IntegrationConnection {
  const def = INTEGRATIONS.find((i) => i.id === id);
  if (!def) throw new Error(`Unknown integration: ${id}`);
  const next: IntegrationConnection = {
    id,
    connectedAt: new Date().toISOString(),
    account,
  };
  const existing = listConnections().filter((c) => c.id !== id);
  writeConnections([...existing, next]);
  return next;
}

export function disconnect(id: string): boolean {
  const existing = listConnections();
  const next = existing.filter((c) => c.id !== id);
  if (next.length === existing.length) return false;
  writeConnections(next);
  return true;
}

function writeConnections(list: IntegrationConnection[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* quota exceeded or storage disabled */
  }
}
