/**
 * FIFO Queue using a circular-index head pointer for O(1) amortized dequeue.
 * Used for FIFO dispatch/notification buffering.
 */
export class Queue {
  constructor() {
    this.items = [];
    this.head = 0;
  }

  enqueue(item) {
    this.items.push(item);
    return this.size();
  }

  dequeue() {
    if (this.isEmpty()) return undefined;
    const item = this.items[this.head];
    this.items[this.head] = undefined;
    this.head += 1;
    // Compact array when head passes half of the backing store
    if (this.head > 64 && this.head * 2 >= this.items.length) {
      this.items = this.items.slice(this.head);
      this.head = 0;
    }
    return item;
  }

  peek() {
    if (this.isEmpty()) return undefined;
    return this.items[this.head];
  }

  isEmpty() {
    return this.size() === 0;
  }

  size() {
    return this.items.length - this.head;
  }

  clear() {
    this.items.length = 0;
    this.head = 0;
  }

  toArray() {
    return this.items.slice(this.head);
  }
}
