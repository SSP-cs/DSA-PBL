# Food Rescue Network

A DSA-based food donation and redistribution system. It decides which surplus food to handle first, finds NGOs nearby that can use it, works out the real road route, and picks the best match before the food expires.

![Dashboard](docs/screenshots/01-dashboard.png)

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer (built and tested on Node 26).

```powershell
npm install
npm start
```

`npm start` builds the app and opens http://localhost:4173. Only `npm install` needs internet.

The build is a single file, so you can also open `dist/index.html` by double-clicking it. Use one method during a demo: the browser keeps separate saved data for each address.

| Command | What it does |
|---|---|
| `npm run dev` | Development server with live reload |
| `npm test` | 44 algorithm and engine tests |
| `npm run build`, then `npm run test:e2e` | 21 checks in a real browser with the network off (needs Edge or Chrome) |
| `npm run bench` | Measured cost of each structure |

## What is implemented

| Concept | File | Used for |
|---|---|---|
| Min-heap with a position map | `src/dsa/MinHeap.js` | Donation queue by expiry, and Dijkstra's priority queue |
| Point-region quadtree | `src/dsa/Quadtree.js` | NGOs within a radius |
| Weighted graph and Dijkstra | `src/dsa/Graph.js` | Shortest road route |
| Greedy matching | `src/dsa/matching.js` | Choosing the NGO |

None of these use a library. React draws the interface, Recharts draws the bar charts and lucide-react supplies the icons.

## Folder structure

```
src/
  dsa/          the four algorithms, plus door-to-door routing
  data/         simulated city, sample organisations, constants
  store/        engine.js (state and live structures), metrics.js, React hook
  components/   map, forms, charts, shared interface parts
  pages/        one file per screen; Lab.jsx is the DSA Lab
tests/          heap, quadtree, graph and engine tests
scripts/        browser test and benchmark
docs/           report, viva questions, demo script, screenshots
```

## Documentation

- [Project report](docs/REPORT.md): problem, objectives, architecture, algorithms, complexity, tests, conclusion
- [Viva questions](docs/VIVA.md)
- [Demo script](docs/DEMO.md)

## Simulated and real

**Simulated:** Greenfield City and its roads, every donor and NGO, the seven days of history, vehicle movement, and road speeds. The figure of 0.5 kg per meal is a planning assumption.

**Real:** the algorithms, every match and route the app calculates, the expiry countdowns (they use your computer's clock), and all data you enter.

## Known limitations

- A donation goes to one NGO. It is not split between several.
- Greedy matching is a heuristic and does not guarantee the best result across all donations.
- Each vehicle makes one trip. Pickups are not combined.
- A vehicle already on the road keeps its route if a road closes. Deliveries that have not left are rerouted.
- Data stays in one browser. There are no logins, and two open tabs can overwrite each other.
- Sample donations expire in real time. Choose **Reset demo data** before presenting.
