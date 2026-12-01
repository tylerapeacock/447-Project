import { useEffect, useState } from "react";
import { getMetrics, getReach } from "./api/api";
import "./KpiCards.css";

// Enrollment term used for "share of enrollment". Must match a term in the
// enrollment table.
const TERM = "Fall 2026";

function formatCount(value) {
  return value == null ? null : value.toLocaleString();
}

function formatPercent(fraction) {
    if (fraction == null) return null;
    const pct = fraction * 100;
    if (pct === 0) return "0%";
    if (pct < 0.1) return "<0.1%";
    return `${pct < 10 ? pct.toFixed(1) : Math.round(pct)}%`;
  }

// The most important numbers, shown above the charts.
// Counts under the privacy threshold come back from the API as null and
// are shown as "Hidden" instead of a number.
function KpiCards() {
  const [reach, setReach] = useState(null);
  const [reportedServed, setReportedServed] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([getReach({ term: TERM }), getMetrics()])
      .then(([reachData, rows]) => {
        setReach(reachData);
        setReportedServed(
          rows
            .filter((r) => r["Metric Type"] === "Students Served")
            .reduce((sum, r) => sum + r["Count"], 0)
        );
      })
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return <p className="kpi-error">Could not load key numbers: {error}</p>;
  }
  if (!reach) {
    return <p className="kpi-loading">Loading key numbers…</p>;
  }

  const threshold = reach["Suppression Threshold"];
  const portfolio = reach["Scope"] === "portfolio";

  const cards = [
    {
      label: "Unique students reached",
      value: formatCount(reach["Unique Students"]),
      note: "Each student counted once",
    },
    {
      label: "Total visits",
      value: formatCount(reach["Total Visits"]),
      note: "Every check-in and service",
    },
    {
      label: "Returning students",
      value: formatCount(reach["Repeat Visitors"]),
      note: "Visited two or more times",
    },
    {
      label: "Share of enrollment",
      value: formatPercent(reach["Share Of Enrollment"]),
      note: `Of all ${TERM} students`,
    },
    // Only the Dean and VP see across units, so only they get this number.
    ...(portfolio
      ? [
          {
            label: "Served by multiple units",
            value: formatCount(reach["Served By Multiple Units"]),
            note: "Used two or more units",
          },
        ]
      : []),
    {
      label: "Students served (reported)",
      value: formatCount(reportedServed),
      note: "Sum of uploaded counts",
    },
  ];

  return (
    <section className="kpi-row" aria-label="Key numbers">
      {cards.map((card) => (
        <div className="kpi-card" key={card.label}>
          <div className="kpi-label">{card.label}</div>
          {card.value == null ? (
            <div className="kpi-value kpi-hidden" title={`Fewer than ${threshold} students, hidden for privacy`}>
              Hidden
            </div>
          ) : (
            <div className="kpi-value">{card.value}</div>
          )}
          <div className="kpi-note">
            {card.value == null ? `Under ${threshold}, hidden for privacy` : card.note}
          </div>
        </div>
      ))}
    </section>
  );
}

export default KpiCards;