import { useEffect, useState } from "react";
import { getSettings } from "./db";
import type { SettingsRecord } from "./types";
import { Settings } from "./components/Settings";
import { Grid } from "./components/Grid";
import { Today } from "./components/Today";

type Tab = "grid" | "today" | "settings";

export default function App() {
  const [settings, setSettings] = useState<SettingsRecord | null>(null);
  const [tab, setTab] = useState<Tab>("grid");
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  if (!settings) return null;

  if (!settings.birthDate) {
    return (
      <div>
        <header className="app-header">
          <h1 className="app-title">Life in weeks</h1>
        </header>
        <Settings onSaved={setSettings} />
      </div>
    );
  }

  return (
    <div>
      <header className="app-header">
        <h1 className="app-title">Life in weeks</h1>
      </header>

      {tab === "grid" && (
        <Grid settings={settings} onSelectWeek={(idx) => setSelectedWeek(idx)} />
      )}
      {tab === "today" && <Today settings={settings} />}
      {tab === "settings" && <Settings onSaved={setSettings} />}

      {selectedWeek !== null && tab === "grid" && (
        <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 8 }}>
          Selected week index {selectedWeek} — week detail view comes in the next step.
        </p>
      )}

      <nav className="nav-tabs">
        <button className={tab === "grid" ? "active" : ""} onClick={() => setTab("grid")}>
          Grid
        </button>
        <button className={tab === "today" ? "active" : ""} onClick={() => setTab("today")}>
          Today
        </button>
        <button className={tab === "settings" ? "active" : ""} onClick={() => setTab("settings")}>
          Settings
        </button>
      </nav>
    </div>
  );
}
