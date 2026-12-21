import test from 'node:test';
import assert from 'node:assert/strict';
import { argumentComplex, complex, conjugateComplex, magnitudeComplex, multiplyComplex, polarComplex, powerComplex, rootsOfUnity } from '../src/complex-math.js';

test('complex construction and arithmetic preserve both components', () => {
  assert.deepEqual(complex(2, -3), { re: 2, im: -3 });
  assert.deepEqual(multiplyComplex(complex(2, 3), complex(4, -5)), { re: 23, im: 2 });
  assert.deepEqual(conjugateComplex(complex(2, 3)), { re: 2, im: -3 });
});

test('magnitude, argument, and polar conversion agree', () => {
  const z = polarComplex(2, Math.PI / 3);
  assert.ok(Math.abs(magnitudeComplex(z) - 2) < 1e-12);
  assert.ok(Math.abs(argumentComplex(z) - Math.PI / 3) < 1e-12);
});

test('integer powers and roots of unity are correct', () => {
  assert.deepEqual(powerComplex(complex(0, 1), 4), { re: 1, im: 0 });
  const roots = rootsOfUnity(8);
  assert.equal(roots.length, 8);
  for (const root of roots) assert.ok(Math.abs(magnitudeComplex(root) - 1) < 1e-12);
  const cycle = powerComplex(roots[3], 8);
  assert.ok(Math.abs(cycle.re - 1) < 1e-12);
  assert.ok(Math.abs(cycle.im) < 1e-12);
});

test('invalid values are rejected at the helper boundary', () => {
  assert.throws(() => complex(Number.NaN, 0), /finite/);
  assert.throws(() => polarComplex(-1, 0), /non-negative/);
  assert.throws(() => powerComplex(complex(1, 0), -1), /non-negative/);
  assert.throws(() => rootsOfUnity(1), /between 2 and 64/);
});
