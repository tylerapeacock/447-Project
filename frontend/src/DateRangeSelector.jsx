import { useState } from "react";

// Dates are ISO strings ("YYYY-MM-DD"), which is what <input type="date"> uses.
export default function DateRangeSelector({
  value,                 // optional: { start: "2026-01-01", end: "2026-01-31" }
  onChange,              // called with { start, end }
  min,                   // optional earliest selectable date
  max,                   // optional latest selectable date
  startLabel = "Start date",
  endLabel = "End date",
  idPrefix = "date-range",
}) {
  const [internal, setInternal] = useState({ start: "", end: "" });
  const isControlled = value !== undefined && value !== null;
  const range = isControlled ? value : internal;

  const update = (next) => {
    if (!isControlled) setInternal(next);
    if (onChange) onChange(next);
  };

  const handleStart = (e) => {
    const start = e.target.value;
    // If the new start is after the end, move the end to match.
    const end = range.end && start > range.end ? start : range.end;
    update({ start, end });
  };

  const handleEnd = (e) => {
    const end = e.target.value;
    // If the new end is before the start, move the start to match.
    const start = range.start && end < range.start ? end : range.start;
    update({ start, end });
  };

  const handleClear = () => update({ start: "", end: "" });

  const hasValue = range.start || range.end;

  return (
    <div className="daterange">
      <style>{css}</style>

      <div className="daterange__field">
        <label className="daterange__label" htmlFor={`${idPrefix}-start`}>
          {startLabel}
        </label>
        <input
          id={`${idPrefix}-start`}
          className="daterange__input"
          type="date"
          value={range.start}
          min={min}
          max={range.end || max}
          onChange={handleStart}
        />
      </div>

      <span className="daterange__sep" aria-hidden="true">
        –
      </span>

      <div className="daterange__field">
        <label className="daterange__label" htmlFor={`${idPrefix}-end`}>
          {endLabel}
        </label>
        <input
          id={`${idPrefix}-end`}
          className="daterange__input"
          type="date"
          value={range.end}
          min={range.start || min}
          max={max}
          onChange={handleEnd}
        />
      </div>

      {hasValue && (
        <button type="button" className="daterange__clear" onClick={handleClear}>
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
          Clear dates
        </button>
      )}
    </div>
  );
}

// Same tokens as CsvChart so the two always match, including dark mode.
// Move this to your own CSS file if you prefer.
const css = `
.daterange {
  --cc-surface: #ffffff;
  --cc-surface-2: #f6f7f9;
  --cc-border: #e4e7ec;
  --cc-text: #101828;
  --cc-muted: #667085;
  --cc-accent: #2563eb;

  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 8px;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: var(--cc-text);
}
@media (prefers-color-scheme: dark) {
  .daterange {
    --cc-surface: #14171d;
    --cc-surface-2: #1c2028;
    --cc-border: #2a303b;
    --cc-text: #eceff4;
    --cc-muted: #939cac;
    --cc-accent: #60a5fa;
  }
}
.daterange *, .daterange *::before, .daterange *::after { box-sizing: border-box; }

.daterange__field { display: flex; flex-direction: column; gap: 4px; }

.daterange__label {
  font-size: 12px;
  font-weight: 500;
  color: var(--cc-muted);
}

.daterange__input {
  height: 34px;
  padding: 0 10px;
  border: 1px solid var(--cc-border);
  border-radius: 9px;
  background: var(--cc-surface);
  color: var(--cc-text);
  color-scheme: light dark; /* native calendar icon and popup follow the theme */
  font: inherit;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  transition: border-color 0.15s, background 0.15s;
}
.daterange__input:hover { background: var(--cc-surface-2); }
.daterange__input:focus-visible {
  outline: 2px solid var(--cc-accent);
  outline-offset: 1px;
  border-color: var(--cc-accent);
}

.daterange__sep {
  height: 34px;
  display: inline-flex;
  align-items: center;
  color: var(--cc-muted);
  font-size: 14px;
}

.daterange__clear {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 10px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--cc-muted);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.daterange__clear:hover { background: var(--cc-surface-2); color: var(--cc-text); }
.daterange__clear:focus-visible {
  outline: 2px solid var(--cc-accent);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .daterange * { transition: none !important; }
}
`;