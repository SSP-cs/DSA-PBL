# Viva questions

## The project

**What problem does it solve?**
It gets surplus food to an organisation that can use it before it expires. That means choosing which donation goes first, who should receive it and which road to take.

**Why four structures instead of one?**
Each answers a different question. The heap answers "what is most urgent?", the quadtree "who is near?", Dijkstra "how far is it by road?", and the greedy matcher "who is the best choice overall?".

**Which parts did you write and which are libraries?**
The heap, quadtree, graph, Dijkstra and matcher are written from scratch in `src/dsa`. React draws the interface, Recharts draws the bar charts and lucide-react provides icons.

**Why is there no backend?**
Nothing here needs one. The algorithms run in the browser and data is saved in localStorage. A real deployment with several users would need a server and a shared database.

## Min-heap

**Why a heap and not a sorted array?**
Finding the minimum is O(1) in both, but inserting into a sorted array costs O(n) because items shift. A heap inserts in O(log n).

**Why not a binary search tree?**
We only need the minimum. A heap gives it in O(1), stays balanced by its shape and needs no pointers. An ordinary BST can become a chain with O(n) operations.

**Is the heap array fully sorted?**
No. Only the parent and child order is guaranteed. The next most urgent item is one of the root's two children.

**How do you cancel a donation in the middle of the heap?**
A map stores each ID's array index. We move the last leaf into the gap, then sift it up or down. That is O(log n); without the map, finding it would be O(n).

**Why might the replacement need to move up?**
The last leaf may come from a different branch and be smaller than the gap's parent. A test covers this case.

**Why is building a heap O(n), not O(n log n)?**
Half the nodes are leaves and do no work, and only a few near the top can move far. The total adds up to O(n).

**What if two donations expire at the same time?**
Both are valid minimums, and either may come out first. The heap is not stable.

## Quadtree

**How does it save work?**
If a quadrant's rectangle does not touch the search circle, every NGO inside is skipped after one check.

**When does a node split?**
When it holds more than two NGOs. It creates four equal quadrants and moves its points into them.

**What is the worst case?**
O(N), when the circle covers everything or the points are clustered together.

**What about two NGOs at the same coordinates?**
They can never be separated by splitting, so a depth limit of 8 stops the subdivision and the leaf holds both.

**Quadtree or k-d tree?**
Both work. A quadtree splits space evenly, is simple to insert into and is easy to show on a map. A k-d tree splits at data points and can be better balanced for fixed data.

**You have 14 NGOs. Is a quadtree necessary?**
Not at that size, and a scan would be fine. In our benchmark with 10,000 points, it tested about 100 instead of 10,000. The structure is chosen for scale.

**Why not choose the NGO straight from the quadtree?**
It measures straight lines. Asha Shelter Home is 2.3 km away in a straight line but 6.5 km by road, because of the river.

## Graph and Dijkstra

**Why an adjacency list?**
Each junction joins only a few roads. A list uses O(V + E) space; a 42 by 42 matrix would be almost empty.

**Why does Dijkstra need non-negative weights?**
Once a node is extracted, its distance is treated as final. A later negative edge could make it shorter and break that. Distances and times are never negative, and the graph refuses negative values.

**What is relaxation?**
Checking whether going through the current node gives a shorter route to a neighbour, and updating it if so.

**What is the complexity?**
O((V + E) log V) with a binary heap. Each node is extracted once and each road can cause one heap update.

**Why not BFS?**
BFS finds the fewest roads, not the shortest distance. It is only correct when every edge weighs the same.

**Why not A\* or Floyd–Warshall?**
A* is good for one target. We need the cost to several NGOs, and one Dijkstra run gives them all. Floyd–Warshall finds all pairs in O(V³), which must be repeated whenever a road closes.

**What happens when a road closes?**
The edge is marked blocked and skipped. Deliveries that have not left are rerouted. A vehicle already on the road keeps its route.

**How do you know it is correct?**
A test compares it with a separate Bellman–Ford implementation from all 42 junctions, for time and distance, with random closures.

## Greedy matching

**What makes it greedy?**
It takes the most urgent donation, gives it the best NGO available now and never revisits the decision.

**Is it optimal?**
Not always. An early donation might take space that a later one needed more. Min-cost flow could optimise all donations together, but it is slower, harder to explain and must be repeated as new food arrives.

**Can you give a case where greedy fails?**
Donation A could go to NGO 1 or NGO 2, and donation B only to NGO 1. If A takes the last space at NGO 1, B has nowhere to go. Giving A to NGO 2 would have served both.

**How were the weights chosen?**
By judgement: need first, then speed and shelf life. They are shown in the app and defined in one place. In practice they should be set with NGOs.

**Why reject some NGOs instead of giving a low score?**
Lack of space or arriving after expiry cannot be made up for by being close. These are hard rules, checked before scoring.

**Why a 15 minute safety margin?**
Travel times are estimates. The margin allows for delay before the food expires.

**What happens if nobody nearby is suitable?**
The search radius grows by 1.6 times until someone fits or it reaches 15 km, which covers the whole city. If there is still no match, the donation can be put on hold.

## Testing and design

**How do you stop an NGO being overfilled?**
Food on its way is subtracted from free space as soon as a match is confirmed. The match is also evaluated again at the moment of confirmation.

**Does the vehicle really follow the route?**
Its position is calculated from the route's own road segments. A unit test checks the whole trip, and a browser test checks the vehicle on screen against the drawn line.

**What is simulated?**
The city, organisations, history, speeds and vehicle movement. The algorithms and the results they calculate are real.

**What would you improve first?**
Splitting large donations between NGOs, then comparing greedy matching with an optimal method.
