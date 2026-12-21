import test from 'node:test';
import assert from 'node:assert/strict';
import { MinHeap } from '../src/dsa/MinHeap.js';

const item = (id, key) => ({ id, key });

test('heap: extraction returns items in ascending key order', () => {
  const heap = new MinHeap();
  [50, 20, 90, 10, 70, 30].forEach((k) => heap.insert(item(`d${k}`, k)));
  const out = [];
  while (heap.size) out.push(heap.extractMin().key);
  assert.deepEqual(out, [10, 20, 30, 50, 70, 90]);
});

test('heap: peek returns the minimum without removing it', () => {
  const heap = new MinHeap();
  heap.insert(item('a', 5)).insert(item('b', 2));
  assert.equal(heap.peek().id, 'b');
  assert.equal(heap.size, 2);
});

test('heap: empty and single-item heaps', () => {
  const heap = new MinHeap();
  assert.equal(heap.peek(), null);
  assert.equal(heap.extractMin(), null);
  heap.insert(item('a', 1));
  assert.equal(heap.extractMin().id, 'a');
  assert.equal(heap.size, 0);
});

test('heap: remove by id keeps the heap valid, including when the filler must sift up', () => {
  const heap = MinHeap.from([1, 10, 2, 11, 12, 3, 4].map((k) => item(`k${k}`, k)), (x) => x.key, (x) => x.id);
  assert.equal(heap.remove('k11').key, 11); // last leaf (4) is smaller than the hole's parent (10)
  assert.ok(heap.isValid());
  assert.equal(heap.remove('missing'), null);
});

test('heap: update moves an item after its key changes', () => {
  const heap = new MinHeap();
  [10, 20, 30, 40].forEach((k) => heap.insert(item(`k${k}`, k)));
  heap.update(item('k40', 1));
  assert.equal(heap.peek().id, 'k40');
  heap.update(item('k40', 99));
  assert.equal(heap.peek().id, 'k10');
  assert.ok(heap.isValid());
});

test('heap: duplicate ids are refused, duplicate keys are fine', () => {
  const heap = new MinHeap();
  heap.insert(item('a', 1)).insert(item('b', 1));
  assert.throws(() => heap.insert(item('a', 3)), /already contains/);
  assert.equal(heap.size, 2);
});

test('heap: 2,000 random operations agree with a sorted list', () => {
  const heap = new MinHeap();
  let model = [];
  for (let i = 0; i < 2000; i++) {
    const r = Math.random();
    if (r < 0.55 || !model.length) {
      const it = item(`i${i}`, Math.floor(Math.random() * 500));
      heap.insert(it);
      model.push(it);
    } else if (r < 0.8) {
      assert.equal(heap.extractMin().key, Math.min(...model.map((m) => m.key)));
      model = model.filter((m) => heap.has(m.id));
    } else {
      const victim = model.splice(Math.floor(Math.random() * model.length), 1)[0];
      assert.equal(heap.remove(victim.id), victim);
    }
    assert.ok(heap.isValid());
    assert.equal(heap.size, model.length);
  }
});
