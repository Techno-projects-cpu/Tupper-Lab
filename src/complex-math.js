export function complex(re = 0, im = 0) {
  if (!Number.isFinite(re) || !Number.isFinite(im)) throw new Error('Complex components must be finite numbers.');
  return { re, im };
}

export function addComplex(a, b) {
  return complex(a.re + b.re, a.im + b.im);
}

export function multiplyComplex(a, b) {
  return complex(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
}

export function conjugateComplex(z) {
  return complex(z.re, -z.im);
}

export function magnitudeComplex(z) {
  return Math.hypot(z.re, z.im);
}

export function argumentComplex(z) {
  return Math.atan2(z.im, z.re);
}

export function polarComplex(radius, angle) {
  if (!Number.isFinite(radius) || radius < 0 || !Number.isFinite(angle)) throw new Error('Polar coordinates need a non-negative radius and finite angle.');
  return complex(radius * Math.cos(angle), radius * Math.sin(angle));
}

export function powerComplex(z, exponent) {
  if (!Number.isSafeInteger(exponent) || exponent < 0) throw new Error('Exponent must be a non-negative safe integer.');
  let result = complex(1, 0), factor = z, power = exponent;
  while (power > 0) {
    if (power % 2 === 1) result = multiplyComplex(result, factor);
    factor = multiplyComplex(factor, factor);
    power = Math.floor(power / 2);
  }
  return result;
}

export function rootsOfUnity(n) {
  if (!Number.isSafeInteger(n) || n < 2 || n > 64) throw new Error('Choose between 2 and 64 roots.');
  return Array.from({ length: n }, (_, k) => polarComplex(1, (2 * Math.PI * k) / n));
}
