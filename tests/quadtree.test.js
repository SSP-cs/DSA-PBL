import test from 'node:test';
import assert from 'node:assert/strict';
import { Quadtree } from '../src/dsa/Quadtree.js';

const BOX = { x: 0, y: 0, w: 100, h: 100 };
const cloud = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, x: Math.random() * 100, y: Math.random() * 100 }));
const ids = (list) => list.map((p) => p.id).sort();

test('quadtree: splits into four quadrants when a leaf overflows', () => {
  const tree = new Quadtree(BOX, 2);
  tree.insert({ id: 'a', x: 10, y: 10 });
  tree.insert({ id: 'b', x: 90, y: 10 });
  assert.equal(tree.children, null);
  tree.insert({ id: 'c', x: 10, y: 90 });
  assert.equal(tree.children.length, 4);
  assert.equal(tree.size, 3);
});

test('quadtree: points outside the bounds are refused', () => {
  assert.equal(new Quadtree(BOX).insert({ id: 'x', x: 101, y: 5 }), false);
});

test('quadtree: points on quadrant and outer borders are stored exactly once', () => {
  const tree = new Quadtree(BOX, 1);
  [[50, 50], [0, 0], [100, 100], [50, 0], [0, 50], [100, 50]].forEach(([x, y], i) => assert.ok(tree.insert({ id: `b${i}`, x, y })));
  assert.equal(tree.size, 6);
  assert.equal(tree.queryRange(BOX).found.length, 6);
});

test('quadtree: identical coordinates do not subdivide forever', () => {
  const tree = new Quadtree(BOX, 1, 6);
  for (let i = 0; i < 20; i++) tree.insert({ id: `s${i}`, x: 33, y: 33 });
  assert.equal(tree.queryCircle(33, 33, 1).found.length, 20);
});

test('quadtree: circle and rectangle queries equal a brute-force scan (200 random queries)', () => {
  const points = cloud(400);
  const tree = new Quadtree(BOX, 4);
  points.forEach((p) => tree.insert(p));
  for (let i = 0; i < 100; i++) {
    const [cx, cy, r] = [Math.random() * 100, Math.random() * 100, Math.random() * 40];
    assert.deepEqual(ids(tree.queryCircle(cx, cy, r).found), ids(points.filter((p) => (p.x - cx) ** 2 + (p.y - cy) ** 2 <= r * r)));
    const rect = { x: cx, y: cy, w: r, h: r };
    assert.deepEqual(ids(tree.queryRange(rect).found), ids(points.filter((p) => p.x >= cx && p.x <= cx + r && p.y >= cy && p.y <= cy + r)));
  }
});

test('quadtree: a small query tests far fewer points than a full scan', () => {
  const tree = new Quadtree(BOX, 4);
  cloud(1000).forEach((p) => tree.insert(p));
  assert.ok(tree.queryCircle(50, 50, 5).stats.pointsTested < 100);
});

test('quadtree: filter skips inactive points; remove merges empty quadrants', () => {
  const tree = new Quadtree(BOX, 1);
  const points = [{ id: 'a', x: 10, y: 10 }, { id: 'b', x: 12, y: 12 }, { id: 'c', x: 90, y: 90 }];
  points.forEach((p) => tree.insert(p));
  assert.deepEqual(ids(tree.queryCircle(11, 11, 5, (p) => p.id !== 'b').found), ['a']);
  assert.ok(tree.remove(points[1]));
  assert.ok(tree.remove(points[2]));
  assert.equal(tree.remove(points[2]), false);
  assert.equal(tree.children, null);
  assert.equal(tree.size, 1);
});
