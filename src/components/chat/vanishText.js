const COLOURS = ["#3442D9", "#6D45DB", "#1F8FD6"];

/** Breaks a sent question into dots that blow away on the canvas over the input. */
export function vanishText(canvas, text, onEnd) {
  const width = canvas?.clientWidth;
  const height = canvas?.clientHeight;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pen = width && !calm ? canvas.getContext("2d", { willReadFrequently: true }) : null;
  if (!pen) return onEnd();

  canvas.width = width * 2;
  canvas.height = height * 2;
  pen.scale(2, 2);
  pen.font = `400 13.6px ${getComputedStyle(canvas).fontFamily}`;
  pen.textBaseline = "middle";
  pen.fillStyle = "#0D1230";
  pen.fillText(text, 0, height / 2);

  const pixels = pen.getImageData(0, 0, width * 2, height * 2).data;
  const dots = [];
  for (let y = 0; y < height; y += 1.5) {
    for (let x = 0; x < width; x += 1.5) {
      const alpha = pixels[(Math.floor(y * 2) * width * 2 + Math.floor(x * 2)) * 4 + 3];
      if (alpha > 90) dots.push({ x, y, size: 1.5, colour: COLOURS[dots.length % 3] });
    }
  }
  let edge = dots.reduce((most, d) => Math.max(most, d.x), 0) + 6;
  const speed = Math.max(6, edge / 26);
  const frame = () => {
    edge -= speed;
    pen.clearRect(0, 0, width, height);
    let left = 0;
    for (const d of dots) {
      if (d.size <= 0) continue;
      left += 1;
      const loose = d.x > edge;
      if (loose) {
        d.x += Math.random() * 2.4 - 0.6;
        d.y += Math.random() * 2.4 - 1.2;
        d.size = Math.max(0, d.size - 0.07);
      }
      pen.fillStyle = loose ? d.colour : "#0D1230";
      pen.fillRect(d.x, d.y, d.size, d.size);
    }
    if (left) requestAnimationFrame(frame);
    else onEnd();
  };
  requestAnimationFrame(frame);
}
