import { DEFAULT_PRESSURE, penWidth } from './core.mjs?v=20261214-vector-ink';

const number = (value) => Number.isFinite(value) ? Number(value.toFixed(3)) : 0;

function escapeAttribute(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
  })[character]);
}

export function vectorStrokePath(stroke) {
  const points = (stroke?.points || []).filter(
    (point) => Number.isFinite(point.x) && Number.isFinite(point.y)
  );
  if (!points.length) return '';

  const radii = points.map((point) =>
    stroke.tool === 'marker'
      ? Math.max(0.5, (Number(stroke.size) || 1) * 2.5)
      : Math.max(0.125, penWidth(Number(stroke.size) || 1, point.p ?? DEFAULT_PRESSURE) / 2)
  );
  if (points.length === 1) {
    const [point] = points;
    const radius = number(radii[0]);
    const x = number(point.x), y = number(point.y);
    return `M ${number(x - radius)} ${y} a ${radius} ${radius} 0 1 0 ${number(radius * 2)} 0 a ${radius} ${radius} 0 1 0 ${number(-radius * 2)} 0 Z`;
  }

  const left = [], right = [];
  for (let i = 0; i < points.length; i++) {
    const before = points[Math.max(0, i - 1)];
    const after = points[Math.min(points.length - 1, i + 1)];
    let dx = after.x - before.x, dy = after.y - before.y;
    let length = Math.hypot(dx, dy);
    if (!length) {
      dx = points[i].x - points[Math.max(0, i - 1)].x;
      dy = points[i].y - points[Math.max(0, i - 1)].y;
      length = Math.hypot(dx, dy) || 1;
    }
    const nx = -dy / length, ny = dx / length, radius = radii[i];
    left.push([number(points[i].x + nx * radius), number(points[i].y + ny * radius)]);
    right.push([number(points[i].x - nx * radius), number(points[i].y - ny * radius)]);
  }

  const commands = [`M ${left[0][0]} ${left[0][1]}`];
  for (const [x, y] of left.slice(1)) commands.push(`L ${x} ${y}`);
  const last = points.length - 1, endRadius = number(radii[last]);
  commands.push(`A ${endRadius} ${endRadius} 0 0 1 ${right[last][0]} ${right[last][1]}`);
  for (let i = right.length - 2; i >= 0; i--) commands.push(`L ${right[i][0]} ${right[i][1]}`);
  const startRadius = number(radii[0]);
  commands.push(`A ${startRadius} ${startRadius} 0 0 1 ${left[0][0]} ${left[0][1]} Z`);
  return commands.join(' ');
}

export function renderVectorElements(elements) {
  return elements.map((element) => {
    if (element?.type === 'stroke' && element.points?.length) {
      if (element.dashed && element.points.length > 1) {
        const points = element.points;
        const d = points.map((point, index) =>
          `${index ? 'L' : 'M'} ${number(point.x)} ${number(point.y)}`
        ).join(' ');
        const width = Math.max(0.125, penWidth(Number(element.size) || 1, points[0].p ?? DEFAULT_PRESSURE));
        const color = escapeAttribute(element.color || '#000000');
        return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${number(width)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${number(Math.max(8, width * 3))} ${number(Math.max(5, width * 2))}"/>`;
      }
      const path = vectorStrokePath(element);
      if (!path) return '';
      const color = escapeAttribute(element.color || '#000000');
      const opacity = element.tool === 'marker' ? ' fill-opacity="0.24"' : '';
      return `<path d="${path}" fill="${color}"${opacity}/>`;
    }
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
