import { useEffect, useState } from "react";
import { getDay, saveDay, getAllTags } from "../db";
import type { SettingsRecord, TagRecord } from "../types";

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function Today({ settings }: { settings: SettingsRecord }) {
  const [date, setDate] = useState(todayISO());
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [newTag, setNewTag] = useState("");
  const [library, setLibrary] = useState<TagRecord[]>([]);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");

  useEffect(() => {
    getAllTags().then(setLibrary);
  }, []);

  useEffect(() => {
    setStatus("idle");
    getDay(date).then((day) => {
      setTags(day?.tags ?? []);
      setNote(day?.note ?? "");
    });
  }, [date]);

  const toggleTag = (name: string) => {
    setTags((t) => (t.includes(name) ? t.filter((x) => x !== name) : [...t, name]));
  };

  const addNewTag = () => {
    const trimmed = newTag.trim();
    if (!trimmed) return;
    if (!tags.includes(trimmed)) setTags((t) => [...t, trimmed]);
    setNewTag("");
  };

  const handleSave = async () => {
    if (!settings.birthDate) return;
    setStatus("saving");
    await saveDay({ date, tags, note, updatedAt: Date.now() }, settings.birthDate);
    setLibrary(await getAllTags());
    setStatus("saved");
  };

  // union of library tags and any already selected today, most-used first
  const suggestions = Array.from(
    new Set([...library.map((t) => t.name), ...tags])
  ).sort((a, b) => {
    const ua = library.find((t) => t.name === a)?.useCount ?? 0;
    const ub = library.find((t) => t.name === b)?.useCount ?? 0;
    return ub - ua;
  });

  return (
    <div>
      <div className="field" style={{ maxWidth: 200, marginBottom: "1.25rem" }}>
        <label htmlFor="log-date">Logging for</label>
        <input id="log-date" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
      </div>

      <div className="card">
        <p style={{ marginTop: 0, fontWeight: 600, fontSize: "0.9rem" }}>What did you do?</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          {suggestions.map((name) => {
            const active = tags.includes(name);
            return (
              <button
                key={name}
                onClick={() => toggleTag(name)}
                style={{
                  border: `1px solid ${active ? "var(--accent)" : "var(--border)"}`,
                  background: active ? "var(--accent)" : "transparent",
                  color: active ? "white" : "var(--text)",
                  borderRadius: 999,
                  padding: "0.4rem 0.85rem",
                  fontSize: "0.85rem",
                }}
              >
                {name}
              </button>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <input
            type="text"
            placeholder="Add a new tag"
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addNewTag()}
            style={{
              flex: 1,
              padding: "0.5rem 0.7rem",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: "0.9rem",
            }}
          />
          <button
            onClick={addNewTag}
            style={{ border: "1px solid var(--border)", background: "transparent", borderRadius: 8, padding: "0 0.9rem" }}
          >
            Add
          </button>
        </div>
      </div>

      <div className="card">
        <p style={{ marginTop: 0, fontWeight: 600, fontSize: "0.9rem" }}>Anything worth remembering?</p>
        <textarea
          rows={4}
          placeholder="Optional note about today..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <button className="primary-btn" onClick={handleSave}>
        {status === "saving" ? "Saving..." : status === "saved" ? "Saved ✓" : "Save"}
      </button>
    </div>
  );
}
