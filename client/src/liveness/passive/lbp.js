const NEIGHBOURS = [
  [-1, -1], [0, -1], [1, -1], [1, 0],
  [1, 1], [0, 1], [-1, 1], [-1, 0],
];


function transitions(bits) {
  let count = 0;
  for (let i = 0; i < 8; i++) {
    if (bits[i] !== bits[(i + 1) % 8]) count++;
  }
  return count;
}


export function lbpHistogram(gray, width, height) {
  const histogram = new Array(10).fill(0);
  const bits = new Array(8);
  let total = 0;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const center = gray[y * width + x];
      let ones = 0;
      for (let k = 0; k < 8; k++) {
        const [dx, dy] = NEIGHBOURS[k];
        bits[k] = gray[(y + dy) * width + (x + dx)] >= center ? 1 : 0;
        ones += bits[k];
      }
      histogram[transitions(bits) <= 2 ? ones : 9]++;
      total++;
    }
  }
  return histogram.map((count) => count / total);
}