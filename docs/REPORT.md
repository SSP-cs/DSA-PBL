# Food Rescue Network: project report

A DSA-based intelligent food donation and redistribution system.

## 1. Problem statement

Restaurants, bakeries and cafeterias often have surplus edible food that is thrown away, while NGOs and shelters struggle to get enough. Connecting the two is not only a matter of listing who has food and who wants it. Someone must decide:

- which donation to handle first, because food expires at different times;
- which organisations are close enough;
- which of them accept that food, need it and have room for it;
- whether a vehicle can get there by road before the food expires.

This project answers each question with a suitable data structure or algorithm and combines the answers into one recommendation.

## 2. Objectives

1. Process donations in order of urgency with a min-heap.
2. Find nearby NGOs without scanning all of them, using a quadtree.
3. Calculate real road routes with Dijkstra's algorithm on a weighted graph.
4. Match each donation to a suitable NGO with a transparent greedy score.
5. Show every algorithm working, step by step, in a usable application.

## 3. System architecture

```
 Pages (React)     Dashboard  Donors  NGOs  Matching  Map  Deliveries  Analytics  DSA Lab
                                   |  calls methods, redraws on change
 Engine            src/store/engine.js: application state, rules, state transitions
                   |                |                |                 |
 DSA core          Min-heap         Quadtree         Graph + Dijkstra  Greedy matcher
                   donations        NGOs             roads             combines all three
                                   |
 Storage           browser localStorage (saved after every change)
```

The engine keeps one live heap, quadtree and graph. Adding a donation inserts into the heap; moving an NGO re-indexes it in the quadtree; closing a road blocks a graph edge. The pages never edit state directly.

There is no server. All the work is algorithmic and fits in the browser, which removes a point of failure during a presentation. The engine does not depend on React, so the tests run the same code the application uses.

### Matching workflow

```
heap root (earliest expiry)
  -> quadtree: active NGOs within the radius (starts at 4 km, widens if none fit)
  -> filters: category accepted? still needed? enough free storage?
  -> Dijkstra: one run from the donor gives the route to every remaining NGO
  -> expiry check: travel + 6 min handling + 15 min safety margin <= time left
  -> score, rank, recommend
  -> coordinator confirms, rejects or puts on hold
```

### Donation states

```
available -> matched -> in transit -> delivered
available -> on hold -> available
matched   -> available          (match undone before dispatch)
available, on hold -> cancelled
available, on hold, matched -> expired
```

The engine refuses any other change.

## 4. Data structures

### 4.1 Min-heap

A complete binary tree stored in an array. For index `i`, the parent is `floor((i - 1) / 2)` and the children are `2i + 1` and `2i + 2`. Every parent has a key no larger than its children, so the smallest key is at index 0. The key is the expiry time.

- **Insert:** append at the end, then swap upward while smaller than the parent.
- **Extract minimum:** take the root, move the last leaf into its place, then swap downward with the smaller child.
- **Remove by ID:** needed when a donation is cancelled. A map from ID to array index finds the item at once; the last leaf fills the gap and moves up or down as required.
- **Expiry sweep:** expired food gathers at the root, so the engine only checks the root until it finds a donation that is still good.

### 4.2 Quadtree

Each node covers a rectangle. A leaf holds up to two NGOs; a third makes it split into four equal quadrants. A radius search compares the circle with each node's rectangle and ignores the whole branch if they do not touch.

A point on a shared border goes to the east or south quadrant, so it is stored exactly once. A depth limit stops endless splitting when several NGOs share the same coordinates.

The quadtree gives **straight-line** distance. It is used only to shortlist.

### 4.3 Graph

The road network has 42 junctions (nodes) and 66 roads (edges), stored as an adjacency list. Each edge holds a length and a travel time based on its road type: 40 km/h on main roads, 30 km/h on bridges and 24 km/h on streets. A blocked flag removes a road from every search.

A river crosses the city and only three bridges span it. This makes the difference between straight-line and road distance easy to see.

## 5. Algorithms

### 5.1 Dijkstra's algorithm

```
dist[source] = 0, all others = infinity
insert source into the min-heap
while the heap is not empty:
    u = extract the minimum                 # its distance is now final
    for each open road (u, v):
        if dist[u] + weight < dist[v]:
            dist[v] = dist[u] + weight
            previous[v] = u
            insert v, or decrease its key if already queued
```

Following `previous` back from the target gives the path. The project uses its own min-heap here, with a real decrease-key operation. The weight can be time or distance.

Buildings are not exactly on a junction, so each joins the network at its nearest junction on the same side of the river. Those short links are added to the distance and time.

### 5.2 Greedy matching

The greedy choice is: take the donation that expires first and give it the highest-scoring feasible NGO now. Earlier decisions are not revisited.

**Hard rules.** An NGO is rejected, with a stated reason, if it is inactive, does not accept the category, has no remaining need, lacks space for the whole donation, cannot be reached by road, or cannot be reached in time. Food already on its way counts as used space.

**Score.** NGOs that pass are scored out of 100:

| Criterion | Points | Calculation |
|---|---|---|
| NGO requirement | 30 | need ÷ quantity, at most 1 |
| Delivery time | 25 | 1 − minutes ÷ 60 |
| Shelf life left | 20 | time left on arrival ÷ time left now |
| Storage headroom | 15 | space left after delivery ÷ capacity |
| Proximity | 10 | 1 − straight-line distance ÷ search radius |

The weights are a design choice: meeting a need comes first, then speed. They are not derived from real data.

**Worked example from the sample data.** Spice Route Kitchen offers 32 kg of cooked meals.

- Evergreen Senior Care is nearest at 1.2 km, but has only 14 kg free, so it is rejected.
- Open Door Night Shelter and Asha Shelter Home are both about 2.3 km away in a straight line. Asha is across the river: 6.5 km by road against 2.7 km.
- Open Door Night Shelter wins with 78 points; Asha scores 69.

## 6. Complexity analysis

n = donations in the queue, N = NGOs, k = NGOs found, V = junctions, E = roads.

| Operation | Time | Extra space |
|---|---|---|
| Heap peek | O(1) | O(1) |
| Heap insert, extract, remove, update | O(log n) | O(1) |
| Heap build | O(n) | O(n) |
| Quadtree insert, remove | O(log N) average, O(depth) worst | O(1) |
| Quadtree radius query | O(log N + k) typical, O(N) worst | O(k) |
| Dijkstra | O((V + E) log V) | O(V) |
| Rank candidates | O(k log k) | O(k) |
| **One complete match** | **O(log N + k log k + (V + E) log V)** | **O(V + k)** |

The quadtree figures assume points are reasonably spread out. If everything is clustered in one spot the tree gives little benefit.

Running Dijkstra once from the donor matters: running it separately for each of k NGOs would multiply the largest term by k.

### Measured results

From `npm run bench` on the development laptop. Times vary between machines and runs.

| Donations processed in expiry order | Min-heap | Repeated linear scan |
|---|---|---|
| 1,000 | 7.7 ms | 2.9 ms |
| 4,000 | 13.6 ms | 39.7 ms |
| 16,000 | 67.9 ms | 1,063.9 ms |

| NGOs | Points tested by the quadtree | Points tested by a full scan |
|---|---|---|
| 100 | 5 | 100 |
| 1,000 | 19 | 1,000 |
| 10,000 | 102 | 10,000 |
| 50,000 | 443 | 50,000 |

For small inputs a plain scan can be faster, because the heap has bookkeeping costs. The heap wins as the queue grows. The same is true of the 14 sample NGOs: the quadtree is there because the approach scales, not because 14 points need it.

## 7. Test cases and results

### Algorithm and engine tests: 44 of 44 passed (`npm test`)

| Area | What is tested | Tests |
|---|---|---|
| Min-heap | Order, peek, empty heap, removal in both directions, key updates, duplicates, 2,000 random operations against a list | 7 |
| Quadtree | Splitting, borders, duplicates, 200 random queries against a full scan, filtering, removal and merging | 7 |
| Graph and Dijkstra | Known path, unreachable nodes, closures, negative weights, every junction against Bellman-Ford with random closures, river and bridge rules, route continuity | 8 |
| Donation queue | Urgent insert, cancel, hold, expiry | 4 |
| Input validation | Donations, donors, NGOs | 2 |
| Matching | Capacity over proximity, category, need, inactivity, expiry, scoring, widening, rejection, root only | 7 |
| Capacity, delivery, roads, NGOs | No overfilling, end-to-end delivery, undo, late dispatch, speed change, rerouting, re-indexing | 7 |
| Persistence | Reload, corrupt data | 2 |

### Browser tests: 21 of 21 passed (`npm run test:e2e`)

These open the built file from disk with the network switched off and use the app as a person would. They cover every page, form errors, adding donations, donors and NGOs, rejecting and confirming a match, the full delivery, saved data after a refresh, a bridge closure, all four lab views, phone layout and console errors.

The delivery check samples the vehicle on screen six times and confirms it is within 3 map units (30 metres) of the drawn Dijkstra route each time.

### Problems found and fixed during testing

- On phones, a hidden table heading made the donor page scroll sideways.
- On phones, the DSA Lab tabs were wider than the screen.
- The form error message appeared behind the dialog. The form now moves to the first field with a problem.

## 8. Screenshots

| | |
|---|---|
| **Donation queue in heap order** ![Donors](screenshots/03-donors.png) | **Add a donation** ![Add donation](screenshots/02-add-donation.png) |
| **NGO management** ![NGOs](screenshots/04-ngos.png) | **Matching with reasons** ![Matching](screenshots/05-matching.png) |
| **Delivery on the Dijkstra route** ![Delivery](screenshots/06-delivery.png) | **Shortest route** ![Map](screenshots/07-city-map.png) |
| **Rerouted after a bridge closure** ![Closure](screenshots/08-road-closed.png) | **Analytics** ![Analytics](screenshots/09-analytics.png) |
| **DSA Lab: heap** ![Heap](screenshots/10-lab-heap.png) | **DSA Lab: quadtree** ![Quadtree](screenshots/11-lab-quadtree.png) |
| **DSA Lab: Dijkstra, part way** ![Dijkstra](screenshots/12-lab-dijkstra.png) | **DSA Lab: Dijkstra, finished** ![Path](screenshots/13-lab-dijkstra-path.png) |
| **DSA Lab: greedy matching** ![Decisions](screenshots/14-lab-matching.png) | **Phone layout** ![Phone](screenshots/15-mobile.png) |

## 9. Simulated and real data

The city, roads, speeds, organisations, people, quantities, seven-day history and vehicle movement are invented. The "meals" figures assume 0.5 kg per meal. No real organisation is represented, and figures such as the rescue rate describe the sample data only.

The algorithms are real, and every match, route and total is calculated from the current data.

## 10. Conclusion

The project shows four classic structures and algorithms solving one practical problem together. The heap decides what is urgent, the quadtree decides who is near, Dijkstra decides who is reachable in time, and the greedy matcher weighs the result. The sample data shows why all four are needed: the nearest NGO is not always suitable, and the nearest on the map is not always nearest by road.

## 11. Future scope

- Split large donations between several NGOs.
- Compare the greedy matcher with an optimal method such as min-cost flow.
- Combine several pickups in one trip (vehicle routing).
- Use real road data from OpenStreetMap and live traffic.
- Add a shared database, logins and notifications for donors and NGOs.
- Try A* search for single routes on larger maps.
- Set the scoring weights with advice from real NGOs.
