import { useEffect, useRef, useState } from "react";
import { addLog, deleteLog, getLogsForDate, todayISO } from "../db";
import { resizeImage } from "../image";
import type { SettingsRecord, LogEntry } from "../types";

export function Log({ settings }: { settings: SettingsRecord }) {
  const [date, setDate] = useState(todayISO());
  const [text, setText] = useState("");
  const [imageData, setImageData] = useState<string | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reload = () => getLogsForDate(date).then(setEntries);

  useEffect(() => {
    reload();
  }, [date]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageBusy(true);
    try {
      const dataUrl = await resizeImage(file);
      setImageData(dataUrl);
    } catch {
      alert("Couldn't read that image, try another one.");
    }
    setImageBusy(false);
    e.target.value = ""; // allow re-selecting the same file later
  };

  const handleAdd = async () => {
    if ((!text.trim() && !imageData) || !settings.birthDate) return;
    setSaving(true);
    await addLog(text, date, settings.birthDate, imageData ?? undefined);
    setText("");
    setImageData(null);
    await reload();
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    await deleteLog(id);
    reload();
  };

  return (
    <div>
      <div className="field" style={{ maxWidth: 200, marginBottom: "1.25rem" }}>
        <label htmlFor="log-date">Logging for</label>
        <input id="log-date" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
      </div>

      <div className="card">
        <p style={{ marginTop: 0, fontWeight: 600, fontSize: "0.9rem" }}>New entry</p>
        <textarea
          rows={3}
          placeholder="What happened? One entry = one commit to this week."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleAdd();
          }}
          style={{ width: "100%", maxWidth: 420 }}
        />

        {imageData && (
          <div style={{ position: "relative", display: "inline-block", marginTop: 8 }}>
            <img
              src={imageData}
              alt="Attached to this entry"
              style={{ maxWidth: 160, maxHeight: 160, borderRadius: 8, display: "block" }}
            />
            <button
              onClick={() => setImageData(null)}
              aria-label="Remove image"
              style={{
                position: "absolute",
                top: -8,
                right: -8,
                width: 24,
                height: 24,
                borderRadius: "50%",
                border: "1px solid var(--border)",
                background: "var(--bg)",
                color: "var(--text)",
                fontSize: 13,
                lineHeight: 1,
              }}
            >
              ×
            </button>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8, maxWidth: 420 }}>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            style={{ display: "none" }}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={imageBusy}
            style={{ border: "1px solid var(--border)", background: "transparent", borderRadius: 8, padding: "0.5rem 0.9rem", fontSize: "0.85rem" }}
          >
            {imageBusy ? "Processing..." : imageData ? "Change photo" : "+ Add photo"}
          </button>
          <button className="primary-btn" onClick={handleAdd} disabled={saving || (!text.trim() && !imageData)}>
            {saving ? "Adding..." : "Add entry"}
          </button>
        </div>
      </div>

      <div className="card">
        <p style={{ marginTop: 0, fontWeight: 600, fontSize: "0.9rem" }}>
          {date} — {entries.length} entr{entries.length === 1 ? "y" : "ies"}
        </p>
        {entries.length === 0 ? (
          <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Nothing logged yet.</p>
        ) : (
          entries.map((entry) => (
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
                {entry.text && <p style={{ margin: 0, fontSize: "0.9rem" }}>{entry.text}</p>}
                {entry.image && (
                  <img
                    src={entry.image}
                    alt="Attached to this entry"
                    style={{ maxWidth: 120, borderRadius: 8, marginTop: 6, display: "block" }}
                  />
                )}
                <p style={{ margin: "6px 0 0", fontSize: "0.75rem", color: "var(--text-muted)" }}>
                  {new Date(entry.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
              <button
                onClick={() => handleDelete(entry.id)}
                style={{ background: "none", border: "none", color: "var(--text-muted)", fontSize: "0.8rem", flexShrink: 0 }}
              >
                Remove
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
