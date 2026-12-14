import React, { useMemo } from "react";
import { ArrowLeftIcon } from "./Icons";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const DAY_LABELS = ["Sun", "", "Tue", "", "Thu", "", "Sat"];

export function toLocalDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function calculateStreakStats(logs) {
  const todayKey = toLocalDateKey(new Date());
  const countsByDate = {};
  let validCount = 0;

  logs.forEach((log) => {
    if (log.logged_date > todayKey) return;
    countsByDate[log.logged_date] = (countsByDate[log.logged_date] || 0) + 1;
    validCount += 1;
  });

  let currentStreak = 0;
  const cursor = new Date();
  if (!countsByDate[toLocalDateKey(cursor)]) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (countsByDate[toLocalDateKey(cursor)]) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  const sortedDates = Object.keys(countsByDate).sort();
  let longestStreak = 0;
  let running = 0;
  let prevTime = null;

  sortedDates.forEach((dateStr) => {
    const [y, m, d] = dateStr.split("-").map(Number);
    const utcTime = Date.UTC(y, m - 1, d);
    if (prevTime !== null && utcTime - prevTime === 86400000) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevTime = utcTime;
  });

  return {
    countsByDate,
    currentStreak,
    longestStreak,
    totalEntries: validCount,
  };
}

export default function StreakHeatmap({
  logs,
  selectedDate,
  onSelectDate,
  onBack,
  profileName,
}) {
  const { countsByDate, currentStreak, longestStreak, totalEntries } = useMemo(
    () => calculateStreakStats(logs),
    [logs],
  );

  const { weeks, monthLabels } = useMemo(() => {
    const today = new Date();
    const todayKey = toLocalDateKey(today);
    const endSunday = new Date(today);
    endSunday.setDate(today.getDate() - today.getDay());

    const totalWeeks = 35;
    const grid = [];
    const months = [];
    let lastLabeledMonth = -1;

    for (let w = totalWeeks - 1; w >= 0; w--) {
      const weekDays = [];
      let labelForCol = "";

      for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
        const cellDate = new Date(endSunday);
        cellDate.setDate(endSunday.getDate() - w * 7 + dayIdx);
        const key = toLocalDateKey(cellDate);
        const isFuture = key > todayKey;
        const count = isFuture ? 0 : countsByDate[key] || 0;

        let level = 0;
        if (count === 1) level = 1;
        else if (count === 2) level = 2;
        else if (count === 3) level = 3;
        else if (count >= 4) level = 4;

        if (dayIdx === 0) {
          const m = cellDate.getMonth();
          if (m !== lastLabeledMonth) {
            labelForCol = MONTH_NAMES[m];
            lastLabeledMonth = m;
          }
        }

        weekDays.push({ key, count, level, isFuture });
      }

      grid.push(weekDays);
      months.push(labelForCol);
    }

    if (months.length > 2 && months[0] && (months[1] || months[2])) {
      months[0] = "";
    }

    return { weeks: grid, monthLabels: months };
  }, [countsByDate]);

  return (
    <section className="focused-page">
      <div className="focused-page-top">
        <button type="button" className="ghost-btn" onClick={onBack}>
          <ArrowLeftIcon />
          <span>Back to Trail</span>
        </button>
        <span className="feed-meta">{profileName}</span>
      </div>

      <div className="heatmap-panel">
        <div className="heatmap-stats-row">
          <div className="stat-box">
            <span className="stat-label">Current Streak</span>
            <span className="stat-value mono">{currentStreak} days</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Longest Streak</span>
            <span className="stat-value mono">{longestStreak} days</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Total Proofs</span>
            <span className="stat-value mono">{totalEntries}</span>
          </div>
          {selectedDate && (
            <button
              type="button"
              className="clear-date-btn"
              onClick={() => onSelectDate(null)}
            >
              Clear {selectedDate} ✕
            </button>
          )}
        </div>

        <div className="heatmap-scroll">
          <div className="heatmap-layout">
            <div className="heatmap-days-col">
              {DAY_LABELS.map((label, idx) => (
                <span key={idx} className="heatmap-day-label">
                  {label}
                </span>
              ))}
            </div>

            <div className="heatmap-grid-wrap">
              <div
                className="heatmap-grid"
                role="grid"
                aria-label="Activity streak heatmap"
              >
                {weeks.map((week, wIdx) => (
                  <div key={wIdx} className="heatmap-col">
                    {week.map((day) => (
                      <button
                        key={day.key}
                        type="button"
                        disabled={day.isFuture}
                        onClick={() => onSelectDate(day.key)}
                        className={`heat-cell level-${day.level} ${
                          day.isFuture ? "future" : ""
                        } ${selectedDate === day.key ? "selected" : ""}`}
                        title={
                          day.isFuture
                            ? ""
                            : `${day.key}: ${day.count} ${
                                day.count === 1 ? "entry" : "entries"
                              }`
                        }
                      />
                    ))}
                  </div>
                ))}
              </div>

              <div className="heatmap-months-row">
                {monthLabels.map((mLabel, idx) => (
                  <span key={idx} className="heatmap-month-slot">
                    {mLabel}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="heatmap-footer">
          <span className="heatmap-hint">
            Click any date square to jump straight to that day&apos;s entries
          </span>
          <div className="heatmap-legend">
            <span>Less</span>
            <span className="heat-cell level-0" />
            <span className="heat-cell level-1" />
            <span className="heat-cell level-2" />
            <span className="heat-cell level-3" />
            <span className="heat-cell level-4" />
            <span>More</span>
          </div>
        </div>
      </div>
    </section>
  );
}
