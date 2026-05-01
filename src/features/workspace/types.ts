export const TAB_IDS = ["plan", "chart", "playbook", "contract"] as const;
export type TabId = (typeof TAB_IDS)[number];

export const TAB_STORAGE_KEY = "fivani-tab";

/** Display labels for each tab. Plan and Contract were renamed to be
    task-oriented ("Now") and reference-oriented ("Reference"). */
export const TAB_LABELS: Record<TabId, string> = {
  plan: "Now",
  chart: "Timeline",
  playbook: "Playbook",
  contract: "Reference",
};

export const KEY_TO_TAB: Record<string, TabId> = {
  "1": "plan",
  "2": "chart",
  "3": "playbook",
  "4": "contract",
};
