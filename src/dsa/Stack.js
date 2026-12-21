/**
 * Bounded or unbounded LIFO Stack.
 * Used for tracking recent user actions and undo history.
 */
export class Stack {
  constructor(maxSize = Infinity) {
    this.items = [];
    this.maxSize = maxSize;
  }

  push(item) {
    if (this.items.length >= this.maxSize) {
      this.items.shift();
    }
    this.items.push(item);
    return this.items.length;
  }

  pop() {
    if (this.isEmpty()) return undefined;
    return this.items.pop();
  }

  peek() {
    if (this.isEmpty()) return undefined;
    return this.items[this.items.length - 1];
  }

  isEmpty() {
    return this.items.length === 0;
  }

  size() {
    return this.items.length;
  }

  clear() {
    this.items.length = 0;
  }

  toArray() {
    return [...this.items].reverse();
  }
}
