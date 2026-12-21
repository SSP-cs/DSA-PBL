import { useEngine, useNow } from '../store/useEngine.js';
import { computeMetrics } from '../store/metrics.js';
import { COLOR, DayColumns, RowBars } from '../components/charts.jsx';
import { duration, num, PageHead, Panel } from '../components/ui.jsx';

export default function Analytics() {
  const { engine } = useEngine();
  const m = computeMetrics(engine, useNow());

  const stats = [
    ['Food donated', `${num(m.donatedKg)} kg`, 'excluding cancelled'],
    ['Food distributed', `${num(m.deliveredKg)} kg`, `${num(m.meals)} meals`],
    ['Expired before delivery', num(m.expiredCount), `${num(m.expiredKg)} kg lost`],
    ['Successful matches', num(m.matches), `${m.completed} delivered`],
    ['Rescue rate', `${Math.round(m.rescueRate * 100)}%`, 'delivered ÷ (delivered + expired)'],
  ];
  const efficiency = [
    ['Average delivery time', duration(m.avgMinutes), 'door to door, with handling'],
    ['Average distance', `${num(m.avgKm, 1)} km`, 'by road'],
    ['Food moved per km', `${num(m.kgPerKm, 1)} kg`, 'higher is better'],
    ['Road to straight line', `${num(m.detour, 2)}×`, 'why Dijkstra matters: roads are longer than the crow flies'],
  ];

  return (
    <>
      <PageHead title="Analytics" note="Includes seven days of simulated history plus everything you do in the app." />
      <dl className="stats five">{stats.map(([label, value, note]) => <div key={label}><dt>{label}</dt><dd>{value}<small>{note}</small></dd></div>)}</dl>

      <div className="grid halves">
        <Panel title="Delivered and expired" note="Kilograms per day">
          <DayColumns stacked height={280} data={m.days} series={[{ key: 'delivered', name: 'Delivered', color: COLOR.green }, { key: 'expired', name: 'Expired', color: COLOR.orange }]} label="Kilograms delivered and expired per day" />
        </Panel>
        <Panel title="Food offered by donors" note="Kilograms per day, excluding cancelled">
          <DayColumns height={280} data={m.days} series={[{ key: 'donated', name: 'Offered', color: COLOR.blue }]} label="Kilograms offered per day" />
        </Panel>
      </div>

      <div className="grid halves">
        <Panel title="NGO storage in use" note="Percent of capacity, including food on its way">
          <RowBars data={m.utilisation} dataKey="percent" unit="%" max={100} color={COLOR.blue} labelWidth={190} rowHeight={32} label="Storage in use" />
        </Panel>
        <div className="side">
          <Panel title="Categories distributed" note="Kilograms, all time">
            <RowBars data={m.categories} dataKey="kg" unit=" kg" label="Delivered" />
          </Panel>
          <Panel title="Delivery efficiency" note={`Across ${m.completed} completed deliveries`}>
            <dl className="facts two">{efficiency.map(([label, value, note]) => <div key={label}><dt>{label}</dt><dd>{value}<small>{note}</small></dd></div>)}</dl>
          </Panel>
        </div>
      </div>

      <details className="data-table">
        <summary>View daily figures as a table</summary>
        <div className="table-wrap"><table>
          <thead><tr><th>Day</th><th className="n">Offered</th><th className="n">Delivered</th><th className="n">Expired</th></tr></thead>
          <tbody>{m.days.map((d) => <tr key={d.day}><td>{d.day}</td><td className="n">{d.donated} kg</td><td className="n">{d.delivered} kg</td><td className="n">{d.expired} kg</td></tr>)}</tbody>
        </table></div>
      </details>
    </>
  );
}
