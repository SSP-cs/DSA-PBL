# Demo script (about 5 minutes)

**Before you start:** run `npm start`, choose **Reset demo data** in the sidebar and set the browser to full screen. Sample donations expire in real time, so reset shortly before you present.

### 1. The problem, on the dashboard (30 seconds)

Point to the map and the **Expiring first** list. "Each dark square has food to give. Each blue circle needs some. The list is our min-heap: whatever expires first is on top."

### 2. Min-heap: urgent food jumps the queue (45 seconds)

1. Choose **Add donation**.
2. Keep Spice Route Kitchen and Cooked meals. Type a food name, enter **16** kg and choose **35 min**.
3. Choose **Add donation**. The message says it is now at the top of the queue.

Go straight to the next step. This food really does expire in 35 minutes, and after about 4 minutes no NGO can be reached with the safety margin.

### 3. Matching: all four parts together (75 seconds)

1. Open **Matching** and read the strip from left to right: heap, quadtree, filters, Dijkstra, score.
2. Scroll to **Every NGO considered**. Point out an NGO rejected for **Expiry** and one rejected for **Category**.
3. Compare **Open Door Night Shelter** with **Asha Shelter Home** in the straight-line and road columns. Asha is across the river.
4. Choose **Confirm match**.

### 4. Delivery on the real route (45 seconds)

1. Choose **Start delivery**. The vehicle loads, then follows the green Dijkstra route.
2. When it says **Delivered**, open the **Dashboard**. Meals distributed has gone up by 32.

### 5. Why not the nearest? (30 seconds)

Open **Matching** again. The next donation is 32 kg of paneer curry. The yellow box explains that Evergreen Senior Care is nearest but has too little space.

### 6. Close a bridge (30 seconds)

Open **City map**. The route to Asha Shelter Home crosses the North Bridge. Choose **Close** beside it and the route moves to the Central Bridge. Reopen it.

### 7. DSA Lab (60 seconds)

1. **Min-heap:** choose **Insert** and watch the swaps, then **Extract minimum**.
2. **Quadtree:** grey areas were skipped without checking the NGOs inside.
3. **Dijkstra:** press play. The priority queue on the right is the same heap class.

### Close

"The heap picks what, the quadtree finds who is near, Dijkstra finds the road, and the greedy score decides."

## If something goes wrong

| Problem | Do this |
|---|---|
| Food has expired, or no NGO fits | **Reset demo data** |
| Port 4173 is busy | Vite prints a different address; use that one |
| `npm start` fails | Open `dist/index.html` directly |
| Only 3 minutes | Do steps 2, 3, 4 and the Dijkstra part of 7 |
