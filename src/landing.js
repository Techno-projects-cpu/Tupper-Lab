import './site.js';
import { WIDTH, HEIGHT, FAMOUS_K, decodeCoordinate } from './math.js';

const canvas = document.getElementById('landing-bitmap');
const context = canvas?.getContext('2d');
const famousLink = document.getElementById('load-famous-link');
if (famousLink) famousLink.href = `/explore.html?k=${FAMOUS_K}`;
if (context) {
  const bitmap = decodeCoordinate(FAMOUS_K);
  context.fillStyle = '#151614';
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.fillStyle = '#f4f4ef';
  for (let row = 0; row < HEIGHT; row++) {
    for (let col = 0; col < WIDTH; col++) {
      if (bitmap[row * WIDTH + col]) context.fillRect(col, row, 1, 1);
    }
  }
}
