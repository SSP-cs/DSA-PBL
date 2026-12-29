# Food Rescue Network — C99 Implementation

A standalone C99 port of the **Food Rescue Network** DSA project (separate from the JS/React web app).

## Data Structures Implemented
- **Binary Min-Heap with position map** (`min_heap.h` / `min_heap.c`) — expiry-ordered donation queue and Dijkstra's priority queue with `O(log n)` decrease-key and remove-by-id.
- **Point-Region Quadtree** (`quadtree.h` / `quadtree.c`) — 2D spatial index (`capacity = 2`, `maxDepth = 8`) for radius queries with pruning stats.
- **Weighted Graph + Dijkstra** (`graph.h` / `graph.c`) — Greenfield City (42 junctions, 66 roads, 3 river bridges) supporting road/bridge closures and Time vs. Distance routing.
- **Greedy Matching Pipeline** (`matching.h` / `matching.c`) — `Min-Heap peek -> Quadtree expanding radius -> Hard filters -> Dijkstra -> 100-point weighted score`.

## Compile & Run
```bash
gcc -std=c99 -Wall -Wextra -O2 main.c min_heap.c quadtree.c graph.c city.c matching.c -lm -o food_rescue
./food_rescue
```
(On Windows with MinGW: `food_rescue.exe`.)
