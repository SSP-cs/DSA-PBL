/**
 * Singly Linked List with head and tail pointers for O(1) append/prepend.
 * Used for chronological delivery and event audit logs.
 */
class ListNode {
  constructor(value, next = null) {
    this.value = value;
    this.next = next;
  }
}

export class LinkedList {
  constructor() {
    this.head = null;
    this.tail = null;
    this._size = 0;
  }

  append(value) {
    const node = new ListNode(value);
    if (!this.head) {
      this.head = node;
      this.tail = node;
    } else {
      this.tail.next = node;
      this.tail = node;
    }
    this._size += 1;
    return node;
  }

  prepend(value) {
    const node = new ListNode(value, this.head);
    this.head = node;
    if (!this.tail) {
      this.tail = node;
    }
    this._size += 1;
    return node;
  }

  removeFirst() {
    if (!this.head) return undefined;
    const value = this.head.value;
    this.head = this.head.next;
    this._size -= 1;
    if (!this.head) {
      this.tail = null;
    }
    return value;
  }

  find(predicate) {
    let curr = this.head;
    while (curr) {
      if (predicate(curr.value)) return curr.value;
      curr = curr.next;
    }
    return undefined;
  }

  removeWhere(predicate) {
    let removed = 0;
    while (this.head && predicate(this.head.value)) {
      this.removeFirst();
      removed += 1;
    }
    if (!this.head) return removed;
    let prev = this.head;
    let curr = this.head.next;
    while (curr) {
      if (predicate(curr.value)) {
        prev.next = curr.next;
        if (curr === this.tail) {
          this.tail = prev;
        }
        this._size -= 1;
        removed += 1;
        curr = prev.next;
      } else {
        prev = curr;
        curr = curr.next;
      }
    }
    return removed;
  }

  size() {
    return this._size;
  }

  isEmpty() {
    return this._size === 0;
  }

  clear() {
    this.head = null;
    this.tail = null;
    this._size = 0;
  }

  toArray() {
    const out = [];
    let curr = this.head;
    while (curr) {
      out.push(curr.value);
      curr = curr.next;
    }
    return out;
  }
}
