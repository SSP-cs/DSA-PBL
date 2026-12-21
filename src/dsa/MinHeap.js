/**
 * MinHeap: array-backed binary heap, written from scratch.
 *
 *   parent(i) = floor((i - 1) / 2)    left(i) = 2i + 1    right(i) = 2i + 2
 *
 * Heap property: key(parent) <= key(child) for every node, so the smallest key
 * is always at index 0. Two parts of the app use this same class:
 *   1. The donation queue, keyed on expiry time (earliest expiry on top).
 *   2. Dijkstra's priority queue, keyed on tentative distance.
 *
 * `pos` maps item id -> array index. Without it, removing a cancelled donation
 * or decreasing a Dijkstra key would need an O(n) scan to locate the item.
 *
 * Complexity (n = items held)
 *   peek O(1) | insert, extractMin, remove, update O(log n)
 *   build from array O(n) | space O(n)
 */
export class MinHeap {
  /**
   * @param {(item) => number} keyOf   priority of an item (smaller = sooner)
   * @param {(item) => string} idOf    unique id of an item
   */
  constructor(keyOf = (x) => x.key, idOf = (x) => x.id) {
    this.keyOf = keyOf;
    this.idOf = idOf;
    this.items = [];
    this.pos = new Map();
    this.swaps = 0; // swaps made by the most recent operation
    this.onStep = null; // optional tracer used by the DSA Lab
  }

  get size() {
    return this.items.length;
  }

  has(id) {
    return this.pos.has(id);
  }

  /** O(1): the minimum always sits at the root. */
  peek() {
    return this.items[0] ?? null;
  }

  /** O(log n): append as the last leaf, then sift up. */
  insert(item) {
    const id = this.idOf(item);
    if (this.pos.has(id)) throw new Error(`Heap already contains ${id}`);
    this.swaps = 0;
    this.items.push(item);
    this.pos.set(id, this.items.length - 1);
    this.#trace('place', [this.items.length - 1], `Place ${id} at the next free leaf, index ${this.items.length - 1}`);
    this.#siftUp(this.items.length - 1);
    return this;
  }

  /** O(log n): take the root, move the last leaf to the root, sift it down. */
  extractMin() {
    if (this.items.length === 0) return null;
    const min = this.items[0];
    this.remove(this.idOf(min));
    return min;
  }

  /**
   * O(log n): remove any item by id. The last leaf fills the hole, and since
   * its key may be smaller or larger than the hole's neighbours we may have to
   * sift in either direction.
   */
  remove(id) {
    const i = this.pos.get(id);
    if (i === undefined) return null;
    this.swaps = 0;
    const removed = this.items[i];
    const last = this.items.pop();
    this.pos.delete(id);
    if (i < this.items.length) {
      this.items[i] = last;
      this.pos.set(this.idOf(last), i);
      this.#trace('move', [i], `Remove ${id}; move last leaf ${this.idOf(last)} into index ${i}`);
      if (!this.#siftUp(i)) this.#siftDown(i);
    } else {
      this.#trace('move', [], `Remove ${id}; it was the last leaf, so nothing needs to move`);
    }
    return removed;
  }

  /** O(log n): replace an item whose key changed (decrease-key / increase-key). */
  update(item) {
    const i = this.pos.get(this.idOf(item));
    if (i === undefined) return false;
    this.swaps = 0;
    this.items[i] = item;
    if (!this.#siftUp(i)) this.#siftDown(i);
    return true;
  }

  /** O(n) bottom-up heap construction (Floyd's method). */
  static from(list, keyOf, idOf) {
    const heap = new MinHeap(keyOf, idOf);
    heap.items = [...list];
    heap.items.forEach((item, i) => heap.pos.set(heap.idOf(item), i));
    for (let i = (heap.items.length >> 1) - 1; i >= 0; i--) heap.#siftDown(i);
    heap.swaps = 0;
    return heap;
  }

  /** Items in priority order without disturbing this heap. O(n log n). */
  toSortedArray() {
    const copy = MinHeap.from(this.items, this.keyOf, this.idOf);
    const out = [];
    while (copy.size) out.push(copy.extractMin());
    return out;
  }

  /** Check the heap property and the position map. Used by the tests. */
  isValid() {
    return this.items.every((item, i) => {
      const parent = (i - 1) >> 1;
      return this.pos.get(this.idOf(item)) === i && (i === 0 || this.keyOf(this.items[parent]) <= this.keyOf(item));
    });
  }

  // Internal maintenance

  /** Move an item up while it is smaller than its parent. Returns true if it moved. */
  #siftUp(i) {
    const start = i;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      const smaller = this.keyOf(this.items[i]) < this.keyOf(this.items[parent]);
      this.#trace('compare', [i, parent], `Compare ${this.idOf(this.items[i])} with parent ${this.idOf(this.items[parent])}: ${smaller ? 'smaller, so swap' : 'not smaller, so stop'}`);
      if (!smaller) break;
      this.#swap(i, parent);
      i = parent;
    }
    return i !== start;
  }

  /** Move an item down, always swapping with the smaller child. */
  #siftDown(i) {
    const n = this.items.length;
    while (true) {
      const left = 2 * i + 1;
      const right = left + 1;
      if (left >= n) return;
      let child = left;
      if (right < n && this.keyOf(this.items[right]) < this.keyOf(this.items[left])) child = right;
      const smaller = this.keyOf(this.items[child]) < this.keyOf(this.items[i]);
      this.#trace('compare', [i, child], `Compare ${this.idOf(this.items[i])} with its smaller child ${this.idOf(this.items[child])}: ${smaller ? 'child is smaller, so swap' : 'heap property holds, so stop'}`);
      if (!smaller) return;
      this.#swap(i, child);
      i = child;
    }
  }

  #swap(a, b) {
    [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
    this.pos.set(this.idOf(this.items[a]), a);
    this.pos.set(this.idOf(this.items[b]), b);
    this.swaps++;
    this.#trace('swap', [a, b], `Swap index ${a} and index ${b}`);
  }

  #trace(type, indices, text) {
    if (this.onStep) this.onStep({ type, indices, text, items: [...this.items] });
  }
}
