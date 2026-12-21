/**
 * Quadtree: a point-region quadtree over 2-D coordinates, written from scratch.
 *
 * Every node covers a rectangle. A leaf stores up to `capacity` points; when it
 * overflows it splits into four equal quadrants (NW, NE, SW, SE) and pushes its
 * points down. A range query skips any node whose rectangle misses the query
 * region, so whole areas of the city are discarded with one comparison.
 *
 * Complexity (n = points, k = points reported, h = depth)
 *   insert / remove  O(h), about O(log n) when points are spread out
 *   range query      about O(log n + k) on average, O(n) worst case
 *   space            O(n) for spread-out points; depth is capped by maxDepth so
 *                    duplicate coordinates cannot cause endless subdivision
 *
 * Distances here are straight-line. They only shortlist candidates. The true
 * delivery cost comes from Dijkstra on the road graph.
 */
export class Quadtree {
  constructor(bounds, capacity = 2, maxDepth = 8, depth = 0) {
    this.bounds = bounds; // { x, y, w, h }
    this.capacity = capacity;
    this.maxDepth = maxDepth;
    this.depth = depth;
    this.points = []; // { id, x, y, ... }; only leaves hold points
    this.children = null; // [NW, NE, SW, SE] once split
  }

  /** O(h): walk to the leaf that owns the point, splitting it if it is full. */
  insert(point) {
    if (!contains(this.bounds, point)) return false;
    if (this.children) return this.#childFor(point).insert(point);
    this.points.push(point);
    if (this.points.length > this.capacity && this.depth < this.maxDepth) this.#subdivide();
    return true;
  }

  /** O(h): remove a point by id and coordinates, merging quadrants that empty out. */
  remove(point) {
    if (!contains(this.bounds, point)) return false;
    if (!this.children) {
      const i = this.points.findIndex((p) => p.id === point.id);
      if (i < 0) return false;
      this.points.splice(i, 1);
      return true;
    }
    const removed = this.#childFor(point).remove(point);
    if (removed && this.children.every((c) => !c.children)) {
      const left = this.children.flatMap((c) => c.points);
      if (left.length <= this.capacity) {
        this.points = left;
        this.children = null;
      }
    }
    return removed;
  }

  /** All points inside an axis-aligned rectangle. */
  queryRange(rect, accept = () => true) {
    const stats = newStats();
    const found = [];
    this.#search(
      (b) => rect.x <= b.x + b.w && rect.x + rect.w >= b.x && rect.y <= b.y + b.h && rect.y + rect.h >= b.y,
      (p) => contains(rect, p),
      accept, found, stats,
    );
    return { found, stats };
  }

  /**
   * All points within `radius` of a centre, each with its straight-line
   * distance. `accept` filters points during the search, which is how inactive
   * NGOs are left out.
   */
  queryCircle(cx, cy, radius, accept = () => true) {
    const stats = newStats();
    const found = [];
    this.#search(
      (b) => {
        // Closest point of the rectangle to the circle's centre.
        const dx = cx - Math.max(b.x, Math.min(cx, b.x + b.w));
        const dy = cy - Math.max(b.y, Math.min(cy, b.y + b.h));
        return dx * dx + dy * dy <= radius * radius;
      },
      (p) => (p.x - cx) ** 2 + (p.y - cy) ** 2 <= radius * radius,
      accept, found, stats,
    );
    return {
      found: found.map((p) => ({ ...p, distance: Math.hypot(p.x - cx, p.y - cy) })),
      stats,
    };
  }

  /** Every node of the tree, for drawing the subdivisions. */
  nodes(out = []) {
    out.push({ bounds: this.bounds, depth: this.depth, leaf: !this.children, count: this.points.length });
    this.children?.forEach((c) => c.nodes(out));
    return out;
  }

  get size() {
    return this.children ? this.children.reduce((s, c) => s + c.size, 0) : this.points.length;
  }

  // Internal

  #search(overlaps, inside, accept, found, stats) {
    stats.nodesVisited++;
    if (!overlaps(this.bounds)) {
      stats.pruned.push(this.bounds); // the whole quadrant is skipped here
      return;
    }
    stats.visited.push(this.bounds);
    if (this.children) {
      this.children.forEach((c) => c.#search(overlaps, inside, accept, found, stats));
      return;
    }
    for (const p of this.points) {
      stats.pointsTested++;
      if (inside(p) && accept(p)) found.push(p);
    }
  }

  #subdivide() {
    const { x, y, w, h } = this.bounds;
    const hw = w / 2;
    const hh = h / 2;
    const make = (nx, ny) => new Quadtree({ x: nx, y: ny, w: hw, h: hh }, this.capacity, this.maxDepth, this.depth + 1);
    this.children = [make(x, y), make(x + hw, y), make(x, y + hh), make(x + hw, y + hh)];
    const moving = this.points;
    this.points = [];
    moving.forEach((p) => this.#childFor(p).insert(p));
  }

  /** Pick a quadrant by midpoint, so a point on a shared edge has exactly one owner. */
  #childFor(p) {
    const { x, y, w, h } = this.bounds;
    const east = p.x >= x + w / 2 ? 1 : 0;
    const south = p.y >= y + h / 2 ? 2 : 0;
    return this.children[south + east];
  }
}

const newStats = () => ({ nodesVisited: 0, pointsTested: 0, visited: [], pruned: [] });

const contains = (b, p) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
