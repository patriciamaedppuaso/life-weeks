import { useEffect, useState } from "react";
import { getSettings } from "./db";
import { pullFromGitHub, pushToGitHub } from "./github";
import type { SettingsRecord } from "./types";
import { Settings } from "./components/Settings";
import { Grid } from "./components/Grid";
import { Log } from "./components/Log";
import { WeekDetail } from "./components/WeekDetail";

type Tab = "grid" | "today" | "settings";

export default function App() {
  const [settings, setSettings] = useState<SettingsRecord | null>(null);
  const [onboarded, setOnboarded] = useState(false);
  // Distinct from `onboarded`: true only if the user was already set up when this
  // page load started. Finishing onboarding *during* this session (via "Start my
  // grid" or a manual "Pull latest") flips `onboarded` but not this — so the
  // auto-pull-on-open effect below doesn't immediately re-pull right behind an
  // action that just set/fetched the data itself.
  const [returningUser, setReturningUser] = useState(false);
  const [tab, setTab] = useState<Tab>("grid");
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
  const [dataVersion, setDataVersion] = useState(0);

  useEffect(() => {
    getSettings().then((s) => {
      setSettings(s);
      setOnboarded(!!s.birthDate);
      setReturningUser(!!s.birthDate);
    });
  }, []);

  // Apply the theme to the document; follow system preference live when set to "system".
  useEffect(() => {
    if (!settings) return;
    const apply = () => {
      const resolved =
        settings.theme === "system"
          ? window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light"
          : settings.theme;
      document.documentElement.setAttribute("data-theme", resolved);
    };
    apply();
    if (settings.theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
  }, [settings?.theme]);

  // Pull on open: if GitHub's configured, grab the latest checkpoint before you start editing.
  // Gated on `returningUser` (not `onboarded`) so this doesn't fire a second, silent
  // pull immediately after onboarding just finished by saving/pulling data itself.
  useEffect(() => {
    if (!returningUser || !settings?.githubRepo || !settings.githubToken) return;
    pullFromGitHub(settings)
      .then(async (result) => {
        if (result) {
          const refreshed = await getSettings();
          setSettings(refreshed);
          setDataVersion((v) => v + 1);
        }
      })
      .catch((e) => console.error("Auto-pull on open failed:", e));
    // only run once, when settings first become available with GitHub configured
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returningUser, settings?.githubRepo, settings?.githubToken]);

  // Push on close/hidden: best-effort checkpoint before you switch devices.
  useEffect(() => {
    const handler = () => {
      if (document.visibilityState === "hidden" && settings?.githubRepo && settings?.githubToken) {
        pushToGitHub(settings).catch((e) => console.error("Auto-push on hide failed:", e));
      }
    };
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, [settings]);

  if (!settings) return null;

  if (!onboarded) {
    return (
      <div>
        <header className="app-header">
          <h1 className="app-title">Life in weeks</h1>
        </header>
        <Settings onSaved={setSettings} onOnboardingComplete={() => setOnboarded(true)} onboarding />
      </div>
    );
  }

  return (
    <div>
      <header className="app-header">
        <h1 className="app-title">Life in weeks</h1>
      </header>

      {selectedWeek !== null ? (
        <WeekDetail
          key={dataVersion}
          weekIndex={selectedWeek}
          settings={settings}
          onClose={() => setSelectedWeek(null)}
        />
      ) : (
        <>
          {tab === "grid" && (
            <Grid key={dataVersion} settings={settings} onSelectWeek={(idx) => setSelectedWeek(idx)} />
          )}
          {tab === "today" && <Log key={dataVersion} settings={settings} />}
          {tab === "settings" && (
            <Settings onSaved={setSettings} onDataChanged={() => setDataVersion((v) => v + 1)} />
          )}
        </>
      )}

      <nav className="nav-tabs">
        <button className={tab === "grid" ? "active" : ""} onClick={() => { setTab("grid"); setSelectedWeek(null); }}>
          Grid
        </button>
        <button className={tab === "today" ? "active" : ""} onClick={() => { setTab("today"); setSelectedWeek(null); }}>
          Log
        </button>
        <button className={tab === "settings" ? "active" : ""} onClick={() => { setTab("settings"); setSelectedWeek(null); }}>
          Settings
        </button>
      </nav>
    </div>
  );
}
