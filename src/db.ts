import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { v4 as uuid } from "uuid";
import type { LogEntry, WeekOverride, MilestoneRecord, SettingsRecord } from "./types";

interface LifeWeeksDB extends DBSchema {
  logs: {
    key: string;
    value: LogEntry;
    indexes: { byWeek: number; byDate: string };
  };
  weeks: { key: number; value: WeekOverride };
  milestones: {
    key: string;
    value: MilestoneRecord;
    indexes: { byWeek: number };
  };
  settings: { key: string; value: SettingsRecord };
}

let dbPromise: Promise<IDBPDatabase<LifeWeeksDB>> | null = null;

export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<LifeWeeksDB>("life-weeks", 3, {
      async upgrade(db, oldVersion, _newVersion, transaction) {
        const existingNames = Array.from(db.objectStoreNames as unknown as string[]);
        if (existingNames.includes("days")) db.deleteObjectStore("days" as never);
        if (existingNames.includes("tags")) db.deleteObjectStore("tags" as never);
        if (!db.objectStoreNames.contains("logs")) {
          const logs = db.createObjectStore("logs", { keyPath: "id" });
          logs.createIndex("byWeek", "weekIndex");
          logs.createIndex("byDate", "date");
        }
        if (!db.objectStoreNames.contains("weeks")) {
          db.createObjectStore("weeks", { keyPath: "weekIndex" });
        }
        if (!db.objectStoreNames.contains("milestones")) {
          const milestones = db.createObjectStore("milestones", { keyPath: "id" });
          milestones.createIndex("byWeek", "weekIndex");
        }
        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "key" });
        }

        // v3: weeks moved from 7-day-since-birthday blocks to real Mon–Sun calendar
        // weeks. Re-key every stored weekIndex so existing logs/milestones/overrides
        // land on the same calendar week they always represented.
        if (oldVersion > 0 && oldVersion < 3) {
          const profile = await transaction.objectStore("settings").get("profile");
          const birthDate = profile?.birthDate;
          if (birthDate) {
            const logsStore = transaction.objectStore("logs");
            for (const log of await logsStore.getAll()) {
              await logsStore.put({ ...log, weekIndex: dateToWeekIndex(log.date, birthDate) });
            }
            const milestonesStore = transaction.objectStore("milestones");
            for (const m of await milestonesStore.getAll()) {
              await milestonesStore.put({ ...m, weekIndex: dateToWeekIndex(m.date, birthDate) });
            }
            const weeksStore = transaction.objectStore("weeks");
            const legacyOverrides = await weeksStore.getAll();
            await weeksStore.clear();
            for (const w of legacyOverrides) {
              const legacyDate = legacyWeekStartDate(w.weekIndex, birthDate);
              await weeksStore.put({ weekIndex: dateToWeekIndex(legacyDate, birthDate), manualOverride: w.manualOverride });
            }
          }
        }
      },
    });
  }
  return dbPromise;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Format using LOCAL date parts, not toISOString (which converts to UTC first
// and can shift the date back a day for timezones ahead of UTC, like PH).
function formatLocalDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayISO(): string {
  return formatLocalDate(new Date());
}

// The old (pre-v3) scheme: exact 7-day blocks starting at the birth date/time,
// not calendar-aligned. Frozen here — used only to migrate legacy weekIndex
// values that have no other date to recompute from (manual shade overrides).
function legacyWeekStartDate(weekIndex: number, birthDate: string): string {
  const birth = new Date(birthDate + "T00:00:00");
  const start = new Date(birth.getTime() + weekIndex * WEEK_MS);
  return formatLocalDate(start);
}

// Monday of the real calendar week containing `d` (weeks run Mon–Sun).
function mondayOnOrBefore(d: Date): Date {
  const day = d.getDay(); // 0 (Sun) .. 6 (Sat)
  const daysSinceMonday = day === 0 ? 6 : day - 1;
  const monday = new Date(d);
  monday.setDate(d.getDate() - daysSinceMonday);
  return monday;
}

export function dateToWeekIndex(dateStr: string, birthDate: string): number {
  const dateMonday = mondayOnOrBefore(new Date(dateStr + "T00:00:00"));
  const birthMonday = mondayOnOrBefore(new Date(birthDate + "T00:00:00"));
  // setDate-based arithmetic above is DST-safe; round (not floor) absorbs the
  // rare case where a DST transition still leaves the ms delta a hair off a
  // whole number of weeks.
  return Math.round((dateMonday.getTime() - birthMonday.getTime()) / WEEK_MS);
}

export function weekIndexToRange(weekIndex: number, birthDate: string) {
  const birthMonday = mondayOnOrBefore(new Date(birthDate + "T00:00:00"));
  const start = new Date(birthMonday);
  start.setDate(start.getDate() + weekIndex * 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return { startDate: formatLocalDate(start), endDate: formatLocalDate(end) };
}

// --- Logs (commit-style entries, no tags) ---

export async function addLog(text: string, date: string, birthDate: string, image?: string): Promise<LogEntry> {
  const db = await getDB();
  const log: LogEntry = {
    id: uuid(),
    date,
    weekIndex: dateToWeekIndex(date, birthDate),
    text: text.trim(),
    image,
    createdAt: Date.now(),
  };
  await db.add("logs", log);
  return log;
}

export async function deleteLog(id: string) {
  const db = await getDB();
  await db.delete("logs", id);
}

export async function getLogsForDate(date: string): Promise<LogEntry[]> {
  const db = await getDB();
  const logs = await db.getAllFromIndex("logs", "byDate", date);
  return logs.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getLogsForWeek(weekIndex: number): Promise<LogEntry[]> {
  const db = await getDB();
  const logs = await db.getAllFromIndex("logs", "byWeek", weekIndex);
  return logs.sort((a, b) => a.createdAt - b.createdAt);
}

export async function getLogCountsByWeek(): Promise<Map<number, number>> {
  const db = await getDB();
  const all = await db.getAll("logs");
  const counts = new Map<number, number>();
  for (const log of all) {
    counts.set(log.weekIndex, (counts.get(log.weekIndex) ?? 0) + 1);
  }
  return counts;
}

// --- GitHub-style quartile shading: bucket by quartiles of your own history ---

export type Quartiles = [number, number, number];

export function computeQuartiles(counts: number[]): Quartiles {
  const nonZero = counts.filter((c) => c > 0).sort((a, b) => a - b);
  if (nonZero.length === 0) return [1, 2, 3];
  const at = (p: number) => nonZero[Math.min(nonZero.length - 1, Math.floor(p * nonZero.length))];
  return [at(0.25), at(0.5), at(0.75)];
}

export function shadeForCount(count: number, quartiles: Quartiles): number {
  if (count <= 0) return 0;
  const [q1, q2, q3] = quartiles;
  if (count <= q1) return 1;
  if (count <= q2) return 2;
  if (count <= q3) return 3;
  return 4;
}

// --- Manual overrides (backfill / correcting a week) ---

export async function getWeekOverrides(): Promise<Map<number, number | null>> {
  const db = await getDB();
  const all = await db.getAll("weeks");
  return new Map(all.map((w) => [w.weekIndex, w.manualOverride]));
}

export async function getWeekOverride(weekIndex: number): Promise<number | null> {
  const db = await getDB();
  const w = await db.get("weeks", weekIndex);
  return w?.manualOverride ?? null;
}

export async function setWeekOverride(weekIndex: number, shade: number | null) {
  const db = await getDB();
  await db.put("weeks", { weekIndex, manualOverride: shade });
}

// --- Milestones ---

export async function getMilestonesByWeek(): Promise<Map<number, MilestoneRecord[]>> {
  const db = await getDB();
  const all = await db.getAll("milestones");
  const map = new Map<number, MilestoneRecord[]>();
  for (const m of all) {
    const list = map.get(m.weekIndex) ?? [];
    list.push(m);
    map.set(m.weekIndex, list);
  }
  return map;
}

export async function getMilestonesForWeek(weekIndex: number): Promise<MilestoneRecord[]> {
  const db = await getDB();
  return db.getAllFromIndex("milestones", "byWeek", weekIndex);
}

export async function saveMilestone(m: MilestoneRecord) {
  const db = await getDB();
  await db.put("milestones", m);
}

export async function deleteMilestone(id: string) {
  const db = await getDB();
  await db.delete("milestones", id);
}

// --- Settings ---

export async function getSettings(): Promise<SettingsRecord> {
  const db = await getDB();
  const existing = await db.get("settings", "profile");
  return (
    existing ?? {
      key: "profile",
      birthDate: null,
      lifespanYears: 90,
      githubRepo: null,
      githubToken: null,
      theme: "system",
    }
  );
}

export async function saveSettings(settings: SettingsRecord) {
  const db = await getDB();
  await db.put("settings", settings);
}

// --- Snapshot export/import for GitHub checkpoint sync ---

export interface Snapshot {
  version: number;
  updatedAt: number;
  profile: { birthDate: string | null; lifespanYears: number };
  logs: LogEntry[];
  weeks: WeekOverride[];
  milestones: MilestoneRecord[];
}

export async function exportSnapshot(settings: SettingsRecord): Promise<Snapshot> {
  const db = await getDB();
  const [logs, weeks, milestones] = await Promise.all([
    db.getAll("logs"),
    db.getAll("weeks"),
    db.getAll("milestones"),
  ]);
  return {
    version: 2,
    updatedAt: Date.now(),
    profile: { birthDate: settings.birthDate, lifespanYears: settings.lifespanYears },
    logs,
    weeks,
    milestones,
  };
}

export async function importSnapshot(snapshot: Snapshot): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["logs", "weeks", "milestones", "settings"], "readwrite");
  const birthDate = snapshot.profile.birthDate;

  // Snapshots pushed before v2 stored weekIndex under the old (non-calendar-aligned)
  // scheme. Logs/milestones self-heal by recomputing from their own `date` field;
  // manual overrides have no date to recompute from, so remap via the frozen legacy
  // formula only when the snapshot predates the switch.
  const isLegacy = (snapshot.version ?? 1) < 2;
  const logs = birthDate
    ? snapshot.logs.map((l) => ({ ...l, weekIndex: dateToWeekIndex(l.date, birthDate) }))
    : snapshot.logs;
  const milestones = birthDate
    ? snapshot.milestones.map((m) => ({ ...m, weekIndex: dateToWeekIndex(m.date, birthDate) }))
    : snapshot.milestones;
  const weeks =
    birthDate && isLegacy
      ? snapshot.weeks.map((w) => ({
          weekIndex: dateToWeekIndex(legacyWeekStartDate(w.weekIndex, birthDate), birthDate),
          manualOverride: w.manualOverride,
        }))
      : snapshot.weeks;

  await tx.objectStore("logs").clear();
  await tx.objectStore("weeks").clear();
  await tx.objectStore("milestones").clear();
  await Promise.all([
    ...logs.map((l) => tx.objectStore("logs").put(l)),
    ...weeks.map((w) => tx.objectStore("weeks").put(w)),
    ...milestones.map((m) => tx.objectStore("milestones").put(m)),
  ]);

  const existing = await tx.objectStore("settings").get("profile");
  await tx.objectStore("settings").put({
    key: "profile",
    birthDate: snapshot.profile.birthDate,
    lifespanYears: snapshot.profile.lifespanYears,
    githubRepo: existing?.githubRepo ?? null,
    githubToken: existing?.githubToken ?? null,
    theme: existing?.theme ?? "system",
  });

  await tx.done;
}
