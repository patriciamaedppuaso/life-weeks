import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type {
  DayRecord,
  WeekRecord,
  MilestoneRecord,
  TagRecord,
  SettingsRecord,
} from "./types";

interface LifeWeeksDB extends DBSchema {
  days: { key: string; value: DayRecord };
  weeks: { key: number; value: WeekRecord };
  milestones: {
    key: string;
    value: MilestoneRecord;
    indexes: { byWeek: number };
  };
  tags: { key: string; value: TagRecord };
  settings: { key: string; value: SettingsRecord };
}

let dbPromise: Promise<IDBPDatabase<LifeWeeksDB>> | null = null;

export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<LifeWeeksDB>("life-weeks", 1, {
      upgrade(db) {
        db.createObjectStore("days", { keyPath: "date" });
        db.createObjectStore("weeks", { keyPath: "weekIndex" });
        const milestones = db.createObjectStore("milestones", { keyPath: "id" });
        milestones.createIndex("byWeek", "weekIndex");
        db.createObjectStore("tags", { keyPath: "name" });
        db.createObjectStore("settings", { keyPath: "key" });
      },
    });
  }
  return dbPromise;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function dateToWeekIndex(dateStr: string, birthDate: string): number {
  const date = new Date(dateStr + "T00:00:00");
  const birth = new Date(birthDate + "T00:00:00");
  return Math.floor((date.getTime() - birth.getTime()) / WEEK_MS);
}

export function weekIndexToRange(weekIndex: number, birthDate: string) {
  const birth = new Date(birthDate + "T00:00:00");
  const start = new Date(birth.getTime() + weekIndex * WEEK_MS);
  const end = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  return { startDate: fmt(start), endDate: fmt(end) };
}

// Intensity: tag count/variety drives most of the shade, a written note adds a bump.
function dayScore(day: DayRecord): number {
  const tagScore = Math.min(day.tags.length, 3); // cap so one huge day doesn't dominate
  const noteBonus = day.note.trim().length > 0 ? 1 : 0;
  return tagScore + noteBonus;
}

function scoreToShade(totalScore: number): number {
  if (totalScore <= 0) return 0;
  if (totalScore <= 2) return 1;
  if (totalScore <= 5) return 2;
  if (totalScore <= 9) return 3;
  return 4;
}

export async function saveDay(day: DayRecord, birthDate: string) {
  const db = await getDB();
  await db.put("days", day);

  // update tag library
  for (const tag of day.tags) {
    const existing = await db.get("tags", tag);
    await db.put("tags", {
      name: tag,
      useCount: (existing?.useCount ?? 0) + 1,
      lastUsed: Date.now(),
    });
  }

  await recomputeWeek(dateToWeekIndex(day.date, birthDate), birthDate);
}

export async function recomputeWeek(weekIndex: number, birthDate: string) {
  const db = await getDB();
  const { startDate, endDate } = weekIndexToRange(weekIndex, birthDate);
  const range = IDBKeyRange.bound(startDate, endDate);
  const days = await db.getAll("days", range);
  const totalScore = days.reduce((sum, d) => sum + dayScore(d), 0);
  const autoShade = scoreToShade(totalScore);

  const existing = await db.get("weeks", weekIndex);
  await db.put("weeks", {
    weekIndex,
    startDate,
    endDate,
    autoShade,
    manualOverride: existing?.manualOverride ?? null,
    updatedAt: Date.now(),
  });
}

export async function setWeekOverride(weekIndex: number, shade: number | null, birthDate: string) {
  const db = await getDB();
  const existing = await db.get("weeks", weekIndex);
  const { startDate, endDate } = weekIndexToRange(weekIndex, birthDate);
  await db.put("weeks", {
    weekIndex,
    startDate,
    endDate,
    autoShade: existing?.autoShade ?? 0,
    manualOverride: shade,
    updatedAt: Date.now(),
  });
}

export function displayShade(week: WeekRecord | undefined): number {
  if (!week) return 0;
  return week.manualOverride ?? week.autoShade;
}

export async function getWeek(weekIndex: number): Promise<WeekRecord | undefined> {
  const db = await getDB();
  return db.get("weeks", weekIndex);
}

export async function getMilestonesForWeek(weekIndex: number): Promise<MilestoneRecord[]> {
  const db = await getDB();
  return db.getAllFromIndex("milestones", "byWeek", weekIndex);
}

export async function getAllWeeks(): Promise<WeekRecord[]> {
  const db = await getDB();
  return db.getAll("weeks");
}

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

export async function saveMilestone(m: MilestoneRecord) {
  const db = await getDB();
  await db.put("milestones", m);
}

export async function deleteMilestone(id: string) {
  const db = await getDB();
  await db.delete("milestones", id);
}

export async function getDaysInWeek(weekIndex: number, birthDate: string): Promise<DayRecord[]> {
  const db = await getDB();
  const { startDate, endDate } = weekIndexToRange(weekIndex, birthDate);
  const range = IDBKeyRange.bound(startDate, endDate);
  return db.getAll("days", range);
}

export async function getDay(date: string): Promise<DayRecord | undefined> {
  const db = await getDB();
  return db.get("days", date);
}

export async function getAllTags(): Promise<TagRecord[]> {
  const db = await getDB();
  const all = await db.getAll("tags");
  return all.sort((a, b) => b.useCount - a.useCount);
}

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
    }
  );
}

export async function saveSettings(settings: SettingsRecord) {
  const db = await getDB();
  await db.put("settings", settings);
}
