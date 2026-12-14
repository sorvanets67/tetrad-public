import { DEFAULT_PRESSURE, penWidth, smoothStrokeSegments } from './core.mjs?v=20261214-soft-pen';

const number = (value) => Number.isFinite(value) ? Number(value.toFixed(3)) : 0;

function escapeAttribute(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
  })[character]);
}

function centerline(points) {
  return points.map((point, index) =>
    `${index ? 'L' : 'M'} ${number(point.x)} ${number(point.y)}`
  ).join(' ');
}

function smoothPath(points) {
  const segments = smoothStrokeSegments(points);
  if (!segments.length) return centerline(points);
  const commands = [`M ${number(segments[0].start.x)} ${number(segments[0].start.y)}`];
  for (const segment of segments) {
    if (segment.control)
      commands.push(`Q ${number(segment.control.x)} ${number(segment.control.y)} ${number(segment.end.x)} ${number(segment.end.y)}`);
    else commands.push(`L ${number(segment.end.x)} ${number(segment.end.y)}`);
  }
  return commands.join(' ');
}

function pointWidth(stroke, point) {
  return stroke.tool === 'marker'
    ? Math.max(0.5, (Number(stroke.size) || 1) * 5)
    : Math.max(0.25, penWidth(Number(stroke.size) || 1, point.p ?? DEFAULT_PRESSURE));
}

function renderStroke(stroke) {
  const points = (stroke.points || []).filter(
    (point) => Number.isFinite(point.x) && Number.isFinite(point.y)
  );
  if (!points.length) return '';

  const color = escapeAttribute(stroke.color || '#000000');
  const marker = stroke.tool === 'marker';
  const opacity = marker ? ' stroke-opacity="0.24"' : '';
  if (points.length === 1) {
    const radius = number(pointWidth(stroke, points[0]) / 2);
    return `<circle cx="${number(points[0].x)}" cy="${number(points[0].y)}" r="${radius}" fill="${color}"${marker ? ' fill-opacity="0.24"' : ''}/>`;
  }

  const common = `fill="none" stroke="${color}"${opacity} stroke-linecap="round" stroke-linejoin="round"`;
  if (marker) {
    return `<path d="${centerline(points)}" ${common} stroke-width="${number(pointWidth(stroke, points[0]))}"/>`;
  }
  if (stroke.dashed) {
    const width = pointWidth(stroke, points[0]);
    return `<path d="${centerline(points)}" ${common} stroke-width="${number(width)}" stroke-dasharray="${number(Math.max(8, width * 3))} ${number(Math.max(5, width * 2))}"/>`;
  }

  if (points.every((point) => (point.p ?? DEFAULT_PRESSURE) === (points[0].p ?? DEFAULT_PRESSURE))) {
    return `<path d="${smoothPath(points)}" ${common} stroke-width="${number(pointWidth(stroke, points[0]))}"/>`;
  }

  // Group segment paths by a quarter-pixel width. This keeps pressure changes
  // while avoiding one SVG node for every tablet sample.
  const groups = new Map();
  for (const segment of smoothStrokeSegments(points)) {
    const width = Math.max(0.25, Math.round(penWidth(Number(stroke.size) || 1, segment.pressure) * 4) / 4);
    const command = segment.control
      ? `M ${number(segment.start.x)} ${number(segment.start.y)} Q ${number(segment.control.x)} ${number(segment.control.y)} ${number(segment.end.x)} ${number(segment.end.y)} `
      : `M ${number(segment.start.x)} ${number(segment.start.y)} L ${number(segment.end.x)} ${number(segment.end.y)} `;
    groups.set(width, `${groups.get(width) || ''}${command}`);
  }
  return [...groups].map(([width, path]) =>
    `<path d="${path}" ${common} stroke-width="${number(width)}"/>`
  ).join('');
}

export function renderVectorElements(elements) {
  return elements.map((element) => {
    if (element?.type === 'stroke' && element.points?.length)
      return renderStroke(element);
    if (element?.type === 'image' && typeof element.src === 'string') {
      return `<image href="${escapeAttribute(element.src)}" x="${number(element.x)}" y="${number(element.y)}" width="${number(element.w)}" height="${number(element.h)}" preserveAspectRatio="none"/>`;
    }
    if (element?.type === 'text' && typeof element.text === 'string') {
      const color = escapeAttribute(element.color || '#000000');
      const fontSize = Math.max(1, number(element.size));
      return element.text.split('\n').map((line, index) =>
        `<text x="${number(element.x)}" y="${number(element.y + index * fontSize * 1.4)}" fill="${color}" font-family="system-ui,sans-serif" font-size="${fontSize}" dominant-baseline="text-before-edge">${escapeAttribute(line)}</text>`
      ).join('');
    }
    return '';
  }).join('');
}
