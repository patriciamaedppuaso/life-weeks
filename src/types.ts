export interface LogEntry {
  id: string;
  date: string; // "YYYY-MM-DD"
  weekIndex: number;
  text: string;
  image?: string; // base64 data URL, resized/compressed client-side
  createdAt: number;
}

export interface WeekOverride {
  weekIndex: number;
  manualOverride: number | null; // 0-4, or null to use the computed shade
}

export const MILESTONE_CATEGORIES = [
  { id: "education", label: "Education", icon: "ti-school", color: "#534AB7" },
  { id: "career", label: "Career", icon: "ti-briefcase", color: "#185FA5" },
  { id: "relationships", label: "Relationships", icon: "ti-heart", color: "#993556" },
  { id: "place", label: "Place", icon: "ti-map-pin", color: "#854F0B" },
  { id: "health", label: "Health", icon: "ti-heart-rate-monitor", color: "#A32D2D" },
  { id: "achievement", label: "Achievement", icon: "ti-trophy", color: "#0F6E56" },
] as const;

export type MilestoneCategory = (typeof MILESTONE_CATEGORIES)[number]["id"];

export interface MilestoneRecord {
  id: string;
  weekIndex: number;
  date: string;
  category: MilestoneCategory;
  title: string;
  note: string;
  updatedAt: number;
}

export interface SettingsRecord {
  key: "profile";
  birthDate: string | null;
  lifespanYears: number;
  githubRepo: string | null;
  githubToken: string | null;
  theme: "light" | "dark" | "system";
}
