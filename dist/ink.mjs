import { DEFAULT_PRESSURE, penWidth, smoothStrokeSegments } from './core.mjs?v=20261214-soft-pen';

// Repaint only the active stroke, never the existing page. Its quadratic
// segments match the finished SVG line and retain each tablet pressure sample.
export function drawPenSamples(c, stroke) {
  const points = stroke.points;
  if (!points.length) return 0;
  c.save();
  c.strokeStyle = c.fillStyle = stroke.color;
  c.lineCap = c.lineJoin = 'round';
  c.globalAlpha = 1;
  if (points.length === 1) {
    c.lineWidth = penWidth(stroke.size, points[0].p ?? DEFAULT_PRESSURE);
    c.beginPath();
    c.arc(points[0].x, points[0].y, c.lineWidth / 2, 0, Math.PI * 2);
    c.fill();
  } else {
    for (const segment of smoothStrokeSegments(points)) {
      c.lineWidth = penWidth(stroke.size, segment.pressure);
      c.beginPath();
      c.moveTo(segment.start.x, segment.start.y);
      if (segment.control)
        c.quadraticCurveTo(
          segment.control.x, segment.control.y,
          segment.end.x, segment.end.y
        );
      else c.lineTo(segment.end.x, segment.end.y);
      c.stroke();
    }
  }
  c.restore();
  return points.length;
}
