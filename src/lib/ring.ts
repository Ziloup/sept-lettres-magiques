export const RING_RADIUS = 48;

function pointOnCircle(radius: number, angle: number) {
  const radians = (angle * Math.PI) / 180;
  return {
    x: 50 + radius * Math.cos(radians),
    y: 50 + radius * Math.sin(radians),
  };
}

export function arcPath(startAngle: number, endAngle: number, radius = RING_RADIUS) {
  const start = pointOnCircle(radius, startAngle);
  const end = pointOnCircle(radius, endAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

export function ringSegment(index: number, total: number) {
  const segments = Math.max(total, 1);
  const segmentAngle = 360 / segments;
  const gap = Math.min(1.4, segmentAngle * 0.22);
  const start = -90 + index * segmentAngle;
  const end = -90 + (index + 1) * segmentAngle - gap;
  return arcPath(start, end);
}
