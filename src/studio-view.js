export function fitRotatedBitmapScale(viewportWidth, viewportHeight, bitmapWidth, bitmapHeight) {
  if (![viewportWidth, viewportHeight].every(Number.isFinite) || viewportWidth <= 0 || viewportHeight <= 0 ||
      !Number.isSafeInteger(bitmapWidth) || bitmapWidth < 1 || !Number.isSafeInteger(bitmapHeight) || bitmapHeight < 1) {
    throw new RangeError('Viewport and bitmap dimensions must be finite and positive.');
  }
  // The rotated bitmap bounds are bitmapHeight × bitmapWidth. Use one scale
  // for both axes so each source pixel remains square on screen.
  return Math.min(viewportWidth / bitmapHeight, viewportHeight / bitmapWidth);
}

export function rasterizeLineIndices(startIndex, endIndex, width, height) {
  if (!Number.isSafeInteger(width) || width < 1 || !Number.isSafeInteger(height) || height < 1 ||
      !Number.isSafeInteger(startIndex) || startIndex < 0 || startIndex >= width * height ||
      !Number.isSafeInteger(endIndex) || endIndex < 0 || endIndex >= width * height) {
    throw new RangeError('Line endpoints must be valid bitmap indices.');
  }
  let x = startIndex % width, y = Math.floor(startIndex / width);
  const targetX = endIndex % width, targetY = Math.floor(endIndex / width);
  const dx = Math.abs(targetX - x), sx = x < targetX ? 1 : -1;
  const dy = Math.abs(targetY - y), sy = y < targetY ? 1 : -1;
  let error = dx - dy;
  const indices = [];
  while (true) {
    indices.push(y * width + x);
    if (x === targetX && y === targetY) break;
    const doubledError = 2 * error;
    if (doubledError > -dy) { error -= dy; x += sx; }
    if (doubledError < dx) { error += dx; y += sy; }
  }
  return indices;
}

export function pixelIndexAtClientPoint(clientX, clientY, rect, width, height, portrait = false) {
  if (!Number.isFinite(clientX) || !Number.isFinite(clientY) || !Number.isFinite(rect?.width) || !Number.isFinite(rect?.height) || rect.width <= 0 || rect.height <= 0 || !Number.isSafeInteger(width) || width < 1 || !Number.isSafeInteger(height) || height < 1) {
    throw new RangeError('Canvas point and dimensions must be finite and positive.');
  }
  let x, y;
  if (portrait) {
    // A 90° clockwise presentation maps vertical screen movement to bitmap x,
    // and horizontal screen movement (right-to-left) to bitmap y.
    x = Math.floor((clientY - rect.top) * width / rect.height);
    y = Math.floor((rect.right - clientX) * height / rect.width);
  } else {
    x = Math.floor((clientX - rect.left) * width / rect.width);
    y = Math.floor((clientY - rect.top) * height / rect.height);
  }
  x = Math.max(0, Math.min(width - 1, x));
  y = Math.max(0, Math.min(height - 1, y));
  return y * width + x;
}
