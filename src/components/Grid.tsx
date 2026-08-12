import { useEffect, useState } from "react";
import {
  getLogCountsByWeek,
  getWeekOverrides,
  getMilestonesByWeek,
  computeQuartiles,
  shadeForCount,
  dateToWeekIndex,
  weekIndexToRange,
  todayISO,
} from "../db";
import { MILESTONE_CATEGORIES } from "../types";
import type { MilestoneRecord, SettingsRecord } from "../types";

const WEEKS_PER_YEAR = 52;
const CELL_PITCH = 11; // button width incl. former gap — see the cell markup below
const ROW_LABEL_WIDTH = 22;
const ROW_LABEL_GAP = 4;
const SHADES = ["var(--shade-0)", "var(--shade-1)", "var(--shade-2)", "var(--shade-3)", "var(--shade-4)"];
const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Every "row" here is one age-year (52 weeks starting near the birthday), so
// the month a given column falls in is the same every row — compute it once
// from row 0 rather than per row.
function monthColumnLabels(birthDate: string): { col: number; label: string }[] {
  const labels: { col: number; label: string }[] = [];
  let prevMonth = -1;
  for (let w = 0; w < WEEKS_PER_YEAR; w++) {
    const { startDate } = weekIndexToRange(w, birthDate);
    const month = new Date(startDate + "T00:00:00").getMonth();
    if (month !== prevMonth) {
      labels.push({ col: w, label: MONTH_ABBR[month] });
      prevMonth = month;
    }
  }
  return labels;
}

export function Grid({
  settings,
  onSelectWeek,
}: {
  settings: SettingsRecord;
  onSelectWeek: (weekIndex: number) => void;
}) {
  const [counts, setCounts] = useState<Map<number, number>>(new Map());
  const [overrides, setOverrides] = useState<Map<number, number | null>>(new Map());
  const [milestones, setMilestones] = useState<Map<number, MilestoneRecord[]>>(new Map());

  useEffect(() => {
    getLogCountsByWeek().then(setCounts);
    getWeekOverrides().then(setOverrides);
    getMilestonesByWeek().then(setMilestones);
  }, []);

  if (!settings.birthDate) return null;

  const nowIndex = dateToWeekIndex(todayISO(), settings.birthDate);
  const totalWeeks = settings.lifespanYears * WEEKS_PER_YEAR;
  const livedCount = Math.min(nowIndex, totalWeeks);

  // quartiles computed from your own history, like GitHub's contribution graph
  const quartiles = computeQuartiles(Array.from(counts.values()));
  const monthLabels = monthColumnLabels(settings.birthDate);

  const rows = [];
  for (let year = 0; year < settings.lifespanYears; year++) {
    const cells = [];
    for (let w = 0; w < WEEKS_PER_YEAR; w++) {
      const idx = year * WEEKS_PER_YEAR + w;
      const isFuture = idx > nowIndex;
      const isCurrent = idx === nowIndex;
      const count = counts.get(idx) ?? 0;
      const override = overrides.get(idx);
      const shadeLevel = isFuture ? 0 : override ?? shadeForCount(count, quartiles);
      const cellMilestones = milestones.get(idx);
      const milestone = cellMilestones?.[0];
      const category = milestone
        ? MILESTONE_CATEGORIES.find((c) => c.id === milestone.category)
        : undefined;

      const label = `Age ${year}, week ${w + 1}${count ? ` — ${count} log${count === 1 ? "" : "s"}` : ""}`;

      cells.push(
        <button
          key={idx}
          type="button"
          onClick={() => onSelectWeek(idx)}
          title={label}
          aria-label={label}
          style={{
            // 11x11 hit target (was a 9x9 div with a 2px gap around it, which
            // meant the gap itself was dead space). The visible square below
            // stays 9x9 — this just reclaims the old gap as tappable area
            // instead of shrinking the grid or changing how it looks.
            width: CELL_PITCH,
            height: CELL_PITCH,
            padding: 1,
            margin: 0,
            background: "none",
            border: "none",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              display: "block",
              width: 9,
              height: 9,
              borderRadius: 2,
              background: isFuture ? "var(--future)" : SHADES[shadeLevel],
              border: isFuture ? "1px solid var(--border)" : "none",
              outline: isCurrent ? "1.5px solid var(--text)" : category ? `1.5px solid ${category.color}` : "none",
              outlineOffset: 0.5,
            }}
          />
        </button>
      );
    }
    rows.push(
      <div key={year} style={{ display: "flex", alignItems: "center" }}>
        <span
          style={{
            width: ROW_LABEL_WIDTH,
            fontSize: 10,
            color: "var(--text-muted)",
            textAlign: "right",
            marginRight: ROW_LABEL_GAP,
            flexShrink: 0,
          }}
        >
          {year % 10 === 0 ? year : ""}
        </span>
        <div style={{ display: "flex" }}>{cells}</div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
        <Stat label="Weeks lived" value={livedCount.toLocaleString()} />
        <Stat label="Weeks left" value={(totalWeeks - livedCount).toLocaleString()} />
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6, marginBottom: 10 }}>
        <span style={{ fontSize: 11, color: "var(--text-muted)" }}>Less</span>
        {SHADES.map((s, i) => (
          <div key={i} style={{ width: 10, height: 10, borderRadius: 2, background: s }} />
        ))}
        <span style={{ fontSize: 11, color: "var(--text-muted)" }}>More</span>
      </div>

      <div style={{ overflowX: "auto", paddingBottom: 8 }}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: 4 }}>
          <span style={{ width: ROW_LABEL_WIDTH, marginRight: ROW_LABEL_GAP, flexShrink: 0 }} />
          <div style={{ position: "relative", height: 12, width: WEEKS_PER_YEAR * CELL_PITCH }}>
            {monthLabels.map(({ col, label }) => (
              <span
                key={col}
                style={{
                  position: "absolute",
                  left: col * CELL_PITCH,
                  fontSize: 9,
                  color: "var(--text-muted)",
                  whiteSpace: "nowrap",
                }}
              >
                {label}
              </span>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>{rows}</div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>{label}</p>
      <p style={{ fontSize: 18, fontWeight: 600, margin: "2px 0 0" }}>{value}</p>
    </div>
  );
}
