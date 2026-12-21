import test from 'node:test';
import assert from 'node:assert/strict';
import { Stack } from '../src/dsa/Stack.js';
import { Queue } from '../src/dsa/Queue.js';
import { LinkedList } from '../src/dsa/LinkedList.js';

test('stack: LIFO push, pop, peek, and bounded capacity', () => {
  const s = new Stack(3);
  assert.equal(s.isEmpty(), true);
  assert.equal(s.pop(), undefined);
  assert.equal(s.peek(), undefined);

  s.push('a');
  s.push('b');
  s.push('c');
  assert.equal(s.size(), 3);
  assert.equal(s.peek(), 'c');
  assert.deepEqual(s.toArray(), ['c', 'b', 'a']);

  // Pushing beyond maxSize drops oldest
  s.push('d');
  assert.equal(s.size(), 3);
  assert.deepEqual(s.toArray(), ['d', 'c', 'b']);

  assert.equal(s.pop(), 'd');
  assert.equal(s.pop(), 'c');
  assert.equal(s.pop(), 'b');
  assert.equal(s.isEmpty(), true);
});

test('queue: FIFO enqueue, dequeue, peek, and compaction', () => {
  const q = new Queue();
  assert.equal(q.isEmpty(), true);
  assert.equal(q.dequeue(), undefined);
  assert.equal(q.peek(), undefined);

  q.enqueue(1);
  q.enqueue(2);
  q.enqueue(3);
  assert.equal(q.size(), 3);
  assert.equal(q.peek(), 1);
  assert.deepEqual(q.toArray(), [1, 2, 3]);

  assert.equal(q.dequeue(), 1);
  assert.equal(q.dequeue(), 2);
  assert.equal(q.size(), 1);
  assert.equal(q.peek(), 3);

  // Stress test compaction
  for (let i = 4; i <= 150; i += 1) q.enqueue(i);
  for (let i = 3; i <= 100; i += 1) {
    assert.equal(q.dequeue(), i);
  }
  assert.equal(q.size(), 50);
  assert.equal(q.peek(), 101);
});

test('linked list: append, prepend, find, removeFirst, removeWhere', () => {
  const list = new LinkedList();
  assert.equal(list.isEmpty(), true);
  assert.equal(list.removeFirst(), undefined);

  list.append({ id: 1, tag: 'a' });
  list.append({ id: 2, tag: 'b' });
  list.prepend({ id: 0, tag: 'start' });
  assert.equal(list.size(), 3);
  assert.deepEqual(
    list.toArray().map((x) => x.id),
    [0, 1, 2]
  );

  assert.equal(list.find((x) => x.id === 1)?.tag, 'a');
  assert.equal(list.find((x) => x.id === 99), undefined);

  const removed = list.removeWhere((x) => x.id === 1 || x.id === 2);
  assert.equal(removed, 2);
  assert.equal(list.size(), 1);
  assert.equal(list.tail.value.id, 0);

  assert.equal(list.removeFirst().id, 0);
  assert.equal(list.isEmpty(), true);
  assert.equal(list.head, null);
  assert.equal(list.tail, null);
});
