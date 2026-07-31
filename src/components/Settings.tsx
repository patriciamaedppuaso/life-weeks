import { useEffect, useState } from "react";
import { getSettings, saveSettings } from "../db";
import type { SettingsRecord } from "../types";

export function Settings({ onSaved }: { onSaved: (s: SettingsRecord) => void }) {
  const [settings, setSettings] = useState<SettingsRecord | null>(null);

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  if (!settings) return null;

  const update = (patch: Partial<SettingsRecord>) =>
    setSettings((s) => (s ? { ...s, ...patch } : s));

  const handleSave = async () => {
    await saveSettings(settings);
    onSaved(settings);
  };

  const isOnboarding = !settings.birthDate;

  return (
    <div>
      {isOnboarding && (
        <p style={{ color: "var(--text-muted)", marginBottom: "1.25rem" }}>
          First, tell the grid when your life started.
        </p>
      )}

      <div className="card">
        <div className="field" style={{ marginBottom: "1rem" }}>
          <label htmlFor="birthdate">Birth date</label>
          <input
            id="birthdate"
            type="date"
            value={settings.birthDate ?? ""}
            onChange={(e) => update({ birthDate: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="lifespan">Assumed lifespan (years)</label>
          <input
            id="lifespan"
            type="number"
            min={1}
            max={120}
            value={settings.lifespanYears}
            onChange={(e) => update({ lifespanYears: Number(e.target.value) })}
          />
        </div>
      </div>

      <div className="card">
        <p style={{ marginTop: 0, fontWeight: 600, fontSize: "0.9rem" }}>
          GitHub backup (optional)
        </p>
        <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginTop: 0 }}>
          Set this up later to sync across devices. Data stays on this device until you do.
        </p>
        <div className="field" style={{ marginBottom: "1rem" }}>
          <label htmlFor="repo">Repo (owner/name)</label>
          <input
            id="repo"
            type="text"
            placeholder="yourname/life-weeks-data"
            value={settings.githubRepo ?? ""}
            onChange={(e) => update({ githubRepo: e.target.value || null })}
          />
        </div>
        <div className="field">
          <label htmlFor="token">Personal access token</label>
          <input
            id="token"
            type="password"
            placeholder="github_pat_..."
            value={settings.githubToken ?? ""}
            onChange={(e) => update({ githubToken: e.target.value || null })}
          />
        </div>
      </div>

      <button
        className="primary-btn"
        disabled={!settings.birthDate}
        onClick={handleSave}
      >
        {isOnboarding ? "Start my grid" : "Save settings"}
      </button>
    </div>
  );
}
