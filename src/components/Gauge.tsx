interface GaugeProps {
  label: string;
  value: number;
  max?: number;
}

// A small donut gauge for a 0-100 stat (energy, fame, review score, popularity) - reads
// faster at a glance than a bare number, per the UI reference notes (2026-11-27).
export function Gauge({ label, value, max = 100 }: GaugeProps) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const color = pct >= 70 ? '#6fbf73' : pct >= 40 ? '#e0a35c' : '#e05c5c';

  return (
    <div className="gauge">
      <div className="gauge-ring" style={{ background: `conic-gradient(${color} ${pct}%, #2a2622 0)` }}>
        <div className="gauge-inner">{Math.round(value)}</div>
      </div>
      <div className="gauge-label">{label}</div>
    </div>
  );
}
