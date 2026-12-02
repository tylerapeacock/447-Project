import { useEffect, useMemo, useState } from "react";
import Papa from "papaparse";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

// ---------------------------------------------------------------------------
// YOUR EXISTING COMPONENT
// Change the path/name to match your file. If its props differ from
// { startDate, endDate, onChange }, edit the <DateRangeSelector /> usage
// near the bottom of this file (look for "ADAPTER").
// ---------------------------------------------------------------------------
import DateRangeSelector from "./DateRangeSelector";

// Mid-tone palette that stays readable in both light and dark mode.
const COLORS = ["#3b82f6", "#f43f5e", "#10b981", "#f59e0b", "#8b5cf6", "#06b6d4"];

// Parse "2024-03-15", "3/15/2024", ISO strings, etc. into a timestamp (ms).
// Plain YYYY-MM-DD is treated as local time so it doesn't shift a day.
function toTimestamp(value) {
  if (value instanceof Date) return value.getTime();
  if (typeof value !== "string" && typeof value !== "number") return NaN;
  const str = String(value).trim();
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (ymd) return new Date(+ymd[1], +ymd[2] - 1, +ymd[3]).getTime();
  return Date.parse(str);
}

function formatDate(ts) {
  return new Date(ts).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// Shorter format for axis ticks so labels don't crowd.
function formatTick(ts) {
  return new Date(ts).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

// Compact numbers on the Y axis (1.2K, 3.4M).
const compactNumber = new Intl.NumberFormat(undefined, {
  notation: "compact",
  maximumFractionDigits: 1,
});

// Timestamp -> "YYYY-MM-DD" (local time), the format the date selector uses.
function toInputDate(ts) {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// Find the first column whose values parse as dates.
function detectDateKey(rows, columns) {
  const sample = rows.slice(0, 10);
  return columns.find(
    (col) =>
      sample.length > 0 &&
      sample.every((r) => r[col] != null && !Number.isNaN(toTimestamp(r[col])))
  );
}

/**
 * Props
 *  - csvUrl:    URL of a CSV file to load (optional)
 *  - csvText:   raw CSV string (optional)
 *  - data:      already-parsed array of row objects (optional)
 *  - dateKey:   name of the date column (auto-detected if omitted)
 *  - valueKeys: array of numeric columns to plot (auto-detected if omitted)
 *  - title:     heading shown above the chart
 *  - width:     chart width. "100%" (responsive) or a number like 900 for a fixed size
 *  - height:    chart height in px
 *  - allowUpload: show a "Choose CSV" file input
 */
export default function CsvChart({
  csvUrl,
  csvText,
  data,
  dateKey,
  valueKeys,
  title = "Data over time",
  width = "100%",
  height = 400,
  allowUpload = true,
}) {
  const [rawRows, setRawRows] = useState(data || []);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [chartType, setChartType] = useState("line");
  const [hidden, setHidden] = useState({}); // series the user turned off
  const [range, setRange] = useState({ startDate: null, endDate: null });

  // ---- Loading ------------------------------------------------------------
  const parseCsv = (text) => {
    const result = Papa.parse(text, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
    });
    if (result.errors.length && result.data.length === 0) {
      setError("Could not parse that CSV file.");
      return;
    }
    setError(null);
    setRawRows(result.data);
    setRange({ startDate: null, endDate: null }); // reset filter for new data
  };

  useEffect(() => {
    if (data) setRawRows(data);
  }, [data]);

  useEffect(() => {
    if (csvText) parseCsv(csvText);
  }, [csvText]);

  useEffect(() => {
    if (!csvUrl) return;
    let cancelled = false;
    setLoading(true);
    fetch(csvUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        return res.text();
      })
      .then((text) => !cancelled && parseCsv(text))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [csvUrl]);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => parseCsv(String(reader.result));
    reader.onerror = () => setError("Could not read that file.");
    reader.readAsText(file);
  };

  // ---- Derive columns -----------------------------------------------------
  const columns = useMemo(
    () => [...new Set(rawRows.flatMap((r) => Object.keys(r)))],
    [rawRows]
  );

  const xKey = dateKey || detectDateKey(rawRows, columns);

  const seriesKeys = useMemo(() => {
    if (valueKeys) return valueKeys;
    return columns
      .filter(
        (col) =>
          col !== xKey &&
          rawRows.some((r) => typeof r[col] === "number")
      )
      .sort(); // same order everywhere, so each type keeps its color
  }, [valueKeys, columns, xKey, rawRows]);

  // Rows with a numeric timestamp, sorted by date.
  const datedRows = useMemo(() => {
    if (!xKey) return [];
    return rawRows
      .map((r) => ({ ...r, __ts: toTimestamp(r[xKey]) }))
      .filter((r) => !Number.isNaN(r.__ts))
      .sort((a, b) => a.__ts - b.__ts);
  }, [rawRows, xKey]);

  const bounds = useMemo(
    () =>
      datedRows.length
        ? {
            min: datedRows[0].__ts,
            max: datedRows[datedRows.length - 1].__ts,
          }
        : null,
    [datedRows]
  );

  // ---- Date range filtering ----------------------------------------------
  const filtered = useMemo(() => {
    const start = range.startDate ? toTimestamp(range.startDate) : -Infinity;
    // Include the whole end day.
    const end = range.endDate
      ? toTimestamp(range.endDate) + 24 * 60 * 60 * 1000 - 1
      : Infinity;
    return datedRows.filter((r) => r.__ts >= start && r.__ts <= end);
  }, [datedRows, range]);

  const toggleSeries = (key) =>
    setHidden((h) => ({ ...h, [key]: !h[key] }));

  // ADAPTER: your selector uses { start, end } as "YYYY-MM-DD" strings;
  // the chart state uses { startDate, endDate }.
  const selector = (
    <DateRangeSelector
      value={{
        start: range.startDate || "",
        end: range.endDate || "",
      }}
      min={bounds ? toInputDate(bounds.min) : undefined}
      max={bounds ? toInputDate(bounds.max) : undefined}
      onChange={({ start, end }) =>
        setRange({ startDate: start || null, endDate: end || null })
      }
      idPrefix={`chart-range-${title.replace(/\s+/g, "-").toLowerCase()}`}
    />
  );

  // ---- Render -------------------------------------------------------------
  const ChartComponent = chartType === "line" ? LineChart : BarChart;

  const chartMargin = { top: 8, right: 12, bottom: 4, left: 0 };

  const chartBody = (
    <ChartComponent data={filtered} margin={chartMargin}>
      <CartesianGrid vertical={false} strokeDasharray="3 3" />
      <XAxis
        dataKey="__ts"
        type={chartType === "line" ? "number" : "category"}
        domain={["dataMin", "dataMax"]}
        scale={chartType === "line" ? "time" : "auto"}
        tickFormatter={formatTick}
        minTickGap={40}
        tickLine={false}
        tickMargin={10}
      />
      <YAxis
        tickFormatter={(v) => compactNumber.format(v)}
        axisLine={false}
        tickLine={false}
        tickMargin={8}
        width={48}
      />
      <Tooltip
        labelFormatter={formatDate}
        cursor={
          chartType === "bar"
            ? { fill: "rgba(127,127,127,0.12)" }
            : { stroke: "rgba(127,127,127,0.45)", strokeDasharray: "3 3" }
        }
        contentStyle={{
          background: "var(--cc-surface)",
          border: "1px solid var(--cc-border)",
          borderRadius: 10,
          boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
          color: "var(--cc-text)",
          fontSize: 13,
          padding: "8px 12px",
        }}
        labelStyle={{ color: "var(--cc-muted)", marginBottom: 4, fontSize: 12 }}
        itemStyle={{ color: "var(--cc-text)", padding: 0 }}
      />
      <Legend
        iconType="circle"
        iconSize={8}
        wrapperStyle={{ fontSize: 13, paddingTop: 12 }}
      />
      {seriesKeys.map((key, i) =>
        chartType === "line" ? (
          <Line
            key={key}
            type="monotone"
            dataKey={key}
            stroke={COLORS[i % COLORS.length]}
            strokeWidth={2}
            dot={filtered.length < 60 ? { r: 3, strokeWidth: 0 } : false}
            activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--cc-surface)" }}
            hide={!!hidden[key]}
            isAnimationActive={false}
          />
        ) : (
          <Bar
            key={key}
            dataKey={key}
            fill={COLORS[i % COLORS.length]}
            radius={[4, 4, 0, 0]}
            maxBarSize={32}
            hide={!!hidden[key]}
            isAnimationActive={false}
          />
        )
      )}
    </ChartComponent>
  );

  const hasChart = xKey && seriesKeys.length > 0;

  return (
    <section className="csvchart" aria-label={title}>
      <style>{css}</style>

      <header className="csvchart__header">
        <h2 className="csvchart__title">{title}</h2>
        <div className="csvchart__controls">
          <div role="group" aria-label="Chart type" className="csvchart__segmented">
            {["line", "bar"].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setChartType(type)}
                aria-pressed={chartType === type}
              >
                {type === "line" ? "Line" : "Bar"}
              </button>
            ))}
          </div>
          {allowUpload && (
            <label className="csvchart__upload">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              Choose CSV
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFile}
                className="csvchart__sr"
              />
            </label>
          )}
        </div>
      </header>

      <div className="csvchart__toolbar">
        <div className="csvchart__selector">{selector}</div>

        {hasChart && (
          <div className="csvchart__chips" role="group" aria-label="Series">
            {seriesKeys.map((key, i) => (
              <label
                key={key}
                className="csvchart__chip"
                data-off={hidden[key] ? "true" : "false"}
              >
                <input
                  type="checkbox"
                  className="csvchart__sr"
                  checked={!hidden[key]}
                  onChange={() => toggleSeries(key)}
                />
                <span
                  className="csvchart__swatch"
                  style={{ background: COLORS[i % COLORS.length] }}
                />
                {key}
              </label>
            ))}
          </div>
        )}
      </div>

      <div className="csvchart__body">
        {loading && (
          <div
            className="csvchart__skeleton"
            style={{ height }}
            role="status"
            aria-label="Loading data"
          />
        )}

        {error && (
          <p role="alert" className="csvchart__banner csvchart__banner--error">
            {error}
          </p>
        )}

        {!loading && !error && rawRows.length === 0 && (
          <div className="csvchart__empty">
            <p className="csvchart__empty-title">No data yet</p>
            <p className="csvchart__empty-text">
              Choose a CSV file with a date column and at least one numeric column.
            </p>
          </div>
        )}

        {!loading && rawRows.length > 0 && !xKey && (
          <p role="alert" className="csvchart__banner csvchart__banner--error">
            No date column found. Pass a <code>dateKey</code> prop with the name of your date column.
          </p>
        )}

        {hasChart && (
          <>
            {filtered.length === 0 ? (
              <div className="csvchart__empty">
                <p className="csvchart__empty-title">Nothing in this range</p>
                <p className="csvchart__empty-text">
                  No rows fall inside the selected date range.
                </p>
              </div>
            ) : typeof width === "number" ? (
              // Fixed size: won't resize with the window
              <div className="csvchart__plot" style={{ width, height }}>
                <ChartComponent
                  width={width}
                  height={height}
                  data={filtered}
                  margin={chartMargin}
                >
                  {chartBody.props.children}
                </ChartComponent>
              </div>
            ) : (
              // Responsive: fills its container
              <div className="csvchart__plot" style={{ width, height }}>
                <ResponsiveContainer width="100%" height="100%">
                  {chartBody}
                </ResponsiveContainer>
              </div>
            )}

            <p className="csvchart__summary">
              Showing {filtered.length} of {datedRows.length} rows
              {bounds && ` (${formatDate(bounds.min)} to ${formatDate(bounds.max)} available)`}
            </p>
          </>
        )}
      </div>
    </section>
  );
}

// Styles live in one injected <style> block so the file works without a
// separate stylesheet. Move this to your own CSS file if you prefer.
// Colors are CSS variables with a dark-mode override.
const css = `
.csvchart {
  --cc-surface: #ffffff;
  --cc-surface-2: #f6f7f9;
  --cc-border: #e4e7ec;
  --cc-text: #101828;
  --cc-muted: #667085;
  --cc-grid: #eceef2;
  --cc-accent: #2563eb;
  --cc-danger: #b42318;
  --cc-danger-bg: #fef3f2;
  --cc-danger-border: #fecdca;

  box-sizing: border-box;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: var(--cc-text);
  background: var(--cc-surface);
  border: 1px solid var(--cc-border);
  border-radius: 14px;
  padding: 20px 24px 16px;
  font-variant-numeric: tabular-nums;
}
@media (prefers-color-scheme: dark) {
  .csvchart {
    --cc-surface: #14171d;
    --cc-surface-2: #1c2028;
    --cc-border: #2a303b;
    --cc-text: #eceff4;
    --cc-muted: #939cac;
    --cc-grid: #262c36;
    --cc-accent: #60a5fa;
    --cc-danger: #fda29b;
    --cc-danger-bg: #2a1614;
    --cc-danger-border: #55231f;
  }
}
.csvchart *, .csvchart *::before, .csvchart *::after { box-sizing: border-box; }

/* Header */
.csvchart__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}
.csvchart__title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.01em;
  line-height: 1.3;
}
.csvchart__controls { display: flex; align-items: center; gap: 8px; }

/* Segmented control */
.csvchart__segmented {
  display: inline-flex;
  padding: 2px;
  gap: 2px;
  background: var(--cc-surface-2);
  border: 1px solid var(--cc-border);
  border-radius: 9px;
}
.csvchart__segmented button {
  padding: 5px 14px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--cc-muted);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, box-shadow 0.15s;
}
.csvchart__segmented button:hover { color: var(--cc-text); }
.csvchart__segmented button[aria-pressed="true"] {
  background: var(--cc-surface);
  color: var(--cc-text);
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.12), 0 0 0 1px var(--cc-border);
}
.csvchart__segmented button:focus-visible,
.csvchart__upload:has(input:focus-visible),
.csvchart__chip:has(input:focus-visible) {
  outline: 2px solid var(--cc-accent);
  outline-offset: 2px;
}

/* Upload button */
.csvchart__upload {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 1px solid var(--cc-border);
  border-radius: 9px;
  background: var(--cc-surface);
  color: var(--cc-text);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}
.csvchart__upload:hover { background: var(--cc-surface-2); }

/* Visually hidden but still focusable */
.csvchart__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

/* Toolbar: date range + series chips */
.csvchart__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
  padding: 12px 0;
  margin-bottom: 8px;
  border-top: 1px solid var(--cc-border);
}
.csvchart__selector { min-width: 0; }
.csvchart__chips { display: flex; flex-wrap: wrap; gap: 6px; }
.csvchart__chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 11px 4px 9px;
  border: 1px solid var(--cc-border);
  border-radius: 999px;
  background: var(--cc-surface);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  user-select: none;
  transition: background 0.15s, color 0.15s, opacity 0.15s;
}
.csvchart__chip:hover { background: var(--cc-surface-2); }
.csvchart__chip[data-off="true"] { color: var(--cc-muted); background: transparent; }
.csvchart__chip[data-off="true"] .csvchart__swatch { opacity: 0.35; }
.csvchart__swatch { width: 8px; height: 8px; border-radius: 50%; flex: none; }

/* Chart area */
.csvchart__body { min-width: 0; }
.csvchart__plot { max-width: 100%; }
.csvchart__plot .recharts-cartesian-grid line { stroke: var(--cc-grid); }
.csvchart__plot .recharts-cartesian-axis-line { stroke: var(--cc-border); }
.csvchart__plot .recharts-cartesian-axis-tick-value { fill: var(--cc-muted); font-size: 12px; }
.csvchart__plot .recharts-legend-item-text { color: var(--cc-muted) !important; }
.csvchart__plot .recharts-surface:focus,
.csvchart__plot .recharts-wrapper:focus { outline: none; }

.csvchart__summary {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--cc-muted);
}

/* States */
.csvchart__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 48px 24px;
  text-align: center;
  border: 1px dashed var(--cc-border);
  border-radius: 12px;
  background: var(--cc-surface-2);
}
.csvchart__empty-title { margin: 0; font-size: 14px; font-weight: 600; }
.csvchart__empty-text { margin: 0; font-size: 13px; color: var(--cc-muted); max-width: 40ch; }

.csvchart__banner {
  margin: 0 0 12px;
  padding: 10px 14px;
  font-size: 13px;
  border-radius: 10px;
  border: 1px solid var(--cc-border);
}
.csvchart__banner--error {
  color: var(--cc-danger);
  background: var(--cc-danger-bg);
  border-color: var(--cc-danger-border);
}
.csvchart__banner code {
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(127, 127, 127, 0.18);
  font-size: 12px;
}

.csvchart__skeleton {
  border-radius: 12px;
  background: linear-gradient(
    90deg,
    var(--cc-surface-2) 0%,
    var(--cc-border) 50%,
    var(--cc-surface-2) 100%
  );
  background-size: 200% 100%;
  animation: csvchart-shimmer 1.4s ease-in-out infinite;
}
@keyframes csvchart-shimmer {
  from { background-position: 200% 0; }
  to { background-position: -200% 0; }
}
@media (prefers-reduced-motion: reduce) {
  .csvchart__skeleton { animation: none; }
  .csvchart * { transition: none !important; }
}

@media (max-width: 560px) {
  .csvchart { padding: 16px; border-radius: 12px; }
}
`;