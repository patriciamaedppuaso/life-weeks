import { useEffect, useState } from "react";
import { getSettings, saveSettings } from "../db";
import { pushToGitHub, pullFromGitHub } from "../github";
import type { SettingsRecord } from "../types";

export function Settings({
  onSaved,
  onDataChanged,
  onOnboardingComplete,
  onboarding = false,
}: {
  onSaved: (s: SettingsRecord) => void;
  onDataChanged?: () => void;
  onOnboardingComplete?: () => void;
  onboarding?: boolean;
}) {
  const [settings, setSettings] = useState<SettingsRecord | null>(null);
  const [savedSettings, setSavedSettings] = useState<SettingsRecord | null>(null);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [githubSaved, setGithubSaved] = useState(false);

  useEffect(() => {
    getSettings().then((s) => {
      setSettings(s);
      setSavedSettings(s);
    });
  }, []);

  if (!settings) return null;

  const update = (patch: Partial<SettingsRecord>) =>
    setSettings((s) => (s ? { ...s, ...patch } : s));

  const handleSave = async () => {
    await saveSettings(settings);
    setSavedSettings(settings);
    onSaved(settings);
    onOnboardingComplete?.();
  };

  const isOnboarding = !settings.birthDate;

  const handleSaveGitHub = async () => {
    await saveSettings(settings);
    setSavedSettings(settings);
    onSaved(settings);
    setGithubSaved(true);
    setSyncStatus(null); // clear any stale push/pull message so the flash is unambiguous
    setTimeout(() => setGithubSaved(false), 2000);
  };

  const handlePush = async () => {
    setSyncing(true);
    setSyncStatus(null);
    try {
      // use persisted creds, not unsaved form edits
      if (!savedSettings) throw new Error("Set a GitHub repo and token in Settings first.");
      await pushToGitHub(savedSettings);
      setSyncStatus("Pushed to GitHub ✓");
    } catch (e) {
      setSyncStatus(e instanceof Error ? e.message : "Push failed");
    }
    setSyncing(false);
  };

  const handlePull = async () => {
    if (!window.confirm("This replaces everything on this device with what's on GitHub. Continue?")) {
      return;
    }
    setSyncing(true);
    setSyncStatus(null);
    try {
      if (!savedSettings) throw new Error("Set a GitHub repo and token in Settings first.");
      const result = await pullFromGitHub(savedSettings);
      if (result === null) {
        setSyncStatus("Nothing's been pushed to this repo yet.");
      } else {
        setSyncStatus("Pulled latest from GitHub ✓");
        const refreshed = await getSettings();
        setSettings(refreshed);
        setSavedSettings(refreshed);
        onSaved(refreshed);
        onDataChanged?.();
        if (refreshed.birthDate) onOnboardingComplete?.();
      }
    } catch (e) {
      setSyncStatus(e instanceof Error ? e.message : "Pull failed");
    }
    setSyncing(false);
  };

  const handleThemeChange = async (theme: SettingsRecord["theme"]) => {
    const next = { ...settings, theme };
    setSettings(next);
    await saveSettings(next);
    setSavedSettings(next);
    onSaved(next);
  };

  return (
    <div>
      {isOnboarding && (
        <p style={{ color: "var(--text-muted)", marginBottom: "1.25rem" }}>
          First, tell the grid when your life started.
        </p>
      )}

      {!isOnboarding && (
        <div className="card">
          <p style={{ marginTop: 0, fontWeight: 600, fontSize: "0.9rem" }}>Appearance</p>
          <div style={{ display: "flex", gap: 8 }}>
            {(["light", "dark", "system"] as const).map((t) => (
              <button
                key={t}
                onClick={() => handleThemeChange(t)}
                style={{
                  flex: 1,
                  textTransform: "capitalize",
                  border: `1px solid ${settings.theme === t ? "var(--accent)" : "var(--border)"}`,
                  background: settings.theme === t ? "var(--accent)" : "transparent",
                  color: settings.theme === t ? "var(--accent-contrast)" : "var(--text)",
                  borderRadius: 8,
                  padding: "0.5rem",
                  fontSize: "0.85rem",
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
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
          GitHub backup
        </p>
        <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginTop: 0 }}>
          A private repo holding one file (data.json). Create a fine-grained personal
          access token scoped to just that repo with read/write on contents.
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
        <div className="field" style={{ marginBottom: "1rem" }}>
          <label htmlFor="token">Personal access token</label>
          <input
            id="token"
            type="password"
            placeholder="github_pat_..."
            value={settings.githubToken ?? ""}
            onChange={(e) => update({ githubToken: e.target.value || null })}
          />
        </div>
        <button
          onClick={handleSaveGitHub}
          style={{ border: "1px solid var(--border)", background: "transparent", borderRadius: 8, padding: "0.5rem 0.9rem", fontSize: "0.85rem", marginBottom: "1rem" }}
        >
          {githubSaved ? "Saved ✓" : "Save GitHub settings"}
        </button>

        {savedSettings?.githubRepo && savedSettings?.githubToken ? (
          <>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="primary-btn" onClick={handlePush} disabled={syncing}>
                {syncing ? "Working..." : "Push to GitHub"}
              </button>
              <button
                onClick={handlePull}
                disabled={syncing}
                style={{ border: "1px solid var(--border)", background: "transparent", borderRadius: 8, padding: "0.6rem 1.1rem", fontSize: "0.9rem" }}
              >
                Pull latest
              </button>
            </div>
            {syncStatus && (
              <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: 8 }}>{syncStatus}</p>
            )}
          </>
        ) : (
          settings.githubRepo &&
          settings.githubToken && (
            <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
              Click "Save GitHub settings" to enable push/pull.
            </p>
          )
        )}
      </div>

      <button className="primary-btn" disabled={!settings.birthDate} onClick={handleSave}>
        {onboarding ? "Start my grid" : "Save settings"}
      </button>
    </div>
  );
}
