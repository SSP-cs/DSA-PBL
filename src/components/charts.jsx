import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export const COLOR = { green: '#1b8a5a', orange: '#d9822b', blue: '#3b6fd4', ink: '#5a6b61', grid: '#e4eae5' };
const axis = { tick: { fill: COLOR.ink, fontSize: 12 }, tickLine: false, axisLine: false };

function Tip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tip">
      <strong>{label}</strong>
      {payload.map((p) => <span key={p.dataKey}><i style={{ background: p.color ?? p.fill }} />{p.name}<b>{Math.round(p.value * 10) / 10}{unit}</b></span>)}
    </div>
  );
}

/** Columns by day. `series` is [{ key, name, color }]; stacked when asked. */
export function DayColumns({ data, series, stacked, height = 240, label }) {
  return (
    <figure className="chart" aria-label={label}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 8, right: 0, left: -14, bottom: 0 }} barGap={2} accessibilityLayer>
          <CartesianGrid vertical={false} stroke={COLOR.grid} />
          <XAxis dataKey="day" {...axis} />
          <YAxis {...axis} width={52} />
          <Tooltip cursor={{ fill: '#f0f5f1' }} content={<Tip unit=" kg" />} />
          {series.length > 1 && <Legend iconType="circle" iconSize={8} align="left" verticalAlign="top" wrapperStyle={{ paddingBottom: 12, paddingLeft: 14 }} formatter={(v) => <span style={{ color: COLOR.ink }}>{v}</span>} />}
          {series.map((s, i) => (
            <Bar
              key={s.key} dataKey={s.key} name={s.name} fill={s.color} maxBarSize={24} stackId={stacked ? 'a' : undefined}
              radius={!stacked || i === series.length - 1 ? [4, 4, 0, 0] : 0}
              stroke={stacked ? '#fff' : undefined} strokeWidth={stacked ? 1 : 0} isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}

/** One measure across named rows, with the value printed at the bar end. */
export function RowBars({ data, dataKey, unit, color = COLOR.green, labelWidth = 120, rowHeight = 36, max, label }) {
  return (
    <figure className="chart" aria-label={label}>
      <ResponsiveContainer width="100%" height={data.length * rowHeight + 8}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 60, left: 0, bottom: 0 }} accessibilityLayer>
          <XAxis type="number" hide domain={[0, max ?? 'dataMax']} />
          <YAxis type="category" dataKey="name" {...axis} width={labelWidth} tick={{ fill: '#26352c', fontSize: 13 }} interval={0} />
          <Tooltip cursor={{ fill: '#f0f5f1' }} content={<Tip unit={unit} />} />
          <Bar dataKey={dataKey} name={label} fill={color} barSize={14} radius={[0, 4, 4, 0]} isAnimationActive={false}>
            <LabelList dataKey={dataKey} position="right" formatter={(v) => `${v}${unit}`} style={{ fill: '#26352c', fontSize: 13, fontWeight: 600 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}
