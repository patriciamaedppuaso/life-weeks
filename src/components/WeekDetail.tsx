import { useEffect, useState } from "react";
import { v4 as uuid } from "uuid";
import {
  getLogsForWeek,
  deleteLog,
  getWeekOverride,
  setWeekOverride,
  getMilestonesForWeek,
  saveMilestone,
  deleteMilestone,
  weekIndexToRange,
} from "../db";
import { MILESTONE_CATEGORIES } from "../types";
import type { LogEntry, MilestoneRecord, SettingsRecord, MilestoneCategory } from "../types";

const SHADES = ["var(--shade-0)", "var(--shade-1)", "var(--shade-2)", "var(--shade-3)", "var(--shade-4)"];

export function WeekDetail({
  weekIndex,
  settings,
  onClose,
}: {
  weekIndex: number;
  settings: SettingsRecord;
  onClose: () => void;
}) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [override, setOverride] = useState<number | null>(null);
  const [milestones, setMilestones] = useState<MilestoneRecord[]>([]);
  const [showMilestoneForm, setShowMilestoneForm] = useState(false);

  const birthDate = settings.birthDate!;
  const { startDate, endDate } = weekIndexToRange(weekIndex, birthDate);

  const reload = () => {
    getLogsForWeek(weekIndex).then(setLogs);
    getWeekOverride(weekIndex).then(setOverride);
    getMilestonesForWeek(weekIndex).then(setMilestones);
  };

  useEffect(reload, [weekIndex]);

  const handleSetShade = async (level: number | null) => {
    await setWeekOverride(weekIndex, level);
    reload();
  };

  const handleDeleteLog = async (id: string) => {
    await deleteLog(id);
    reload();
  };

  return (
    <div>
      <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--accent)", padding: 0, marginBottom: "1rem", fontSize: "0.85rem" }}>
        ← Back to grid
      </button>

      <h2 style={{ fontSize: "1.05rem", margin: "0 0 0.25rem" }}>
        {startDate} — {endDate}
      </h2>
      <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", margin: "0 0 1.25rem" }}>
        Week {weekIndex} of your life · {logs.length} log{logs.length === 1 ? "" : "s"}
      </p>

      <div className="card">
        <p style={{ marginTop: 0, fontWeight: 600, fontSize: "0.9rem" }}>Shade</p>
        <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          {SHADES.map((color, level) => (
            <button
              key={level}
              onClick={() => handleSetShade(level)}
              aria-label={`Set shade level ${level}`}
              style={{
                width: 32,
                height: 32,
                borderRadius: 6,
                background: color,
                border: override === level ? "2px solid var(--text)" : "1px solid var(--border)",
              }}
            />
          ))}
        </div>
        <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", margin: 0 }}>
          {override != null ? "Manually set. " : "Auto-calculated from log count below. "}
          {override != null && (
            <button
              onClick={() => handleSetShade(null)}
              style={{ background: "none", border: "none", color: "var(--accent)", padding: 0, fontSize: "0.8rem" }}
            >
              Reset to auto
            </button>
          )}
        </p>
      </div>

      <div className="card">
        <p style={{ marginTop: 0, fontWeight: 600, fontSize: "0.9rem" }}>Entries</p>
        {logs.length === 0 ? (
          <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Nothing logged this week yet.</p>
        ) : (
          logs.map((entry) => (
            <div
              key={entry.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 12,
                padding: "0.5rem 0",
                borderTop: "1px solid var(--border)",
              }}
            >
              <div>
                <p style={{ margin: 0, fontSize: "0.9rem" }}>{entry.text}</p>
                {entry.image && (
                  <img
                    src={entry.image}
                    alt="Attached to this entry"
                    style={{ maxWidth: 140, borderRadius: 8, marginTop: 6, display: "block" }}
                  />
                )}
                <p style={{ margin: "6px 0 0", fontSize: "0.75rem", color: "var(--text-muted)" }}>{entry.date}</p>
              </div>
              <button
                onClick={() => handleDeleteLog(entry.id)}
                style={{ background: "none", border: "none", color: "var(--text-muted)", fontSize: "0.8rem", flexShrink: 0 }}
              >
                Remove
              </button>
            </div>
          ))
        )}
      </div>

      <div className="card">
        <p style={{ marginTop: 0, fontWeight: 600, fontSize: "0.9rem" }}>Milestone</p>
        {milestones.length > 0 ? (
          milestones.map((m) => <MilestoneRow key={m.id} milestone={m} onDeleted={reload} />)
        ) : showMilestoneForm ? (
          <MilestoneForm
            weekIndex={weekIndex}
            date={startDate}
            onSaved={() => {
              setShowMilestoneForm(false);
              reload();
            }}
            onCancel={() => setShowMilestoneForm(false)}
          />
        ) : (
          <button
            onClick={() => setShowMilestoneForm(true)}
            style={{ border: "1px solid var(--border)", background: "transparent", borderRadius: 8, padding: "0.5rem 0.9rem", fontSize: "0.85rem" }}
          >
            + Add milestone
          </button>
        )}
      </div>
    </div>
  );
}

function MilestoneRow({ milestone, onDeleted }: { milestone: MilestoneRecord; onDeleted: () => void }) {
  const category = MILESTONE_CATEGORIES.find((c) => c.id === milestone.category)!;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
      <div>
        <p style={{ margin: "0 0 2px", fontWeight: 600, fontSize: "0.9rem" }}>
          <i className={`ti ${category.icon}`} style={{ color: category.color, marginRight: 6 }} aria-hidden="true" />
          {milestone.title}
        </p>
        <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--text-muted)" }}>{category.label}</p>
        {milestone.note && <p style={{ margin: "4px 0 0", fontSize: "0.85rem" }}>{milestone.note}</p>}
      </div>
      <button
        onClick={() => deleteMilestone(milestone.id).then(onDeleted)}
        style={{ background: "none", border: "none", color: "var(--text-muted)", fontSize: "0.8rem" }}
      >
        Remove
      </button>
    </div>
  );
}

function MilestoneForm({
  weekIndex,
  date,
  onSaved,
  onCancel,
}: {
  weekIndex: number;
  date: string;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [category, setCategory] = useState<MilestoneCategory>("achievement");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");

  const handleSave = async () => {
    if (!title.trim()) return;
    await saveMilestone({
      id: uuid(),
      weekIndex,
      date,
      category,
      title: title.trim(),
      note: note.trim(),
      updatedAt: Date.now(),
    });
    onSaved();
  };

  return (
    <div>
      <div className="field" style={{ marginBottom: 10 }}>
        <label htmlFor="m-category">Category</label>
        <select id="m-category" value={category} onChange={(e) => setCategory(e.target.value as MilestoneCategory)}>
          {MILESTONE_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <div className="field" style={{ marginBottom: 10 }}>
        <label htmlFor="m-title">Title</label>
        <input id="m-title" type="text" placeholder="e.g. Graduated college" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="field" style={{ marginBottom: 12 }}>
        <label htmlFor="m-note">Note (optional)</label>
        <textarea id="m-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button className="primary-btn" onClick={handleSave}>
          Save milestone
        </button>
        <button onClick={onCancel} style={{ background: "none", border: "1px solid var(--border)", borderRadius: 8, padding: "0 0.9rem" }}>
          Cancel
        </button>
      </div>
    </div>
  );
}
