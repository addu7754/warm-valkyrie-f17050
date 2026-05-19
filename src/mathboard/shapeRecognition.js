const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function bounds(points) {
  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return {
    minX,
    maxX,
    minY,
    maxY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    diag: Math.hypot(Math.max(1, maxX - minX), Math.max(1, maxY - minY)),
  };
}

function pathLength(points) {
  let len = 0;
  for (let i = 1; i < points.length; i++) len += distance(points[i - 1], points[i]);
  return len;
}

function angleDistance(a, b) {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

function snapLineAngle(angle) {
  const commonAngles = [0, Math.PI / 4, Math.PI / 2, -Math.PI / 4];
  let bestAngle = angle;
  let bestDistance = Infinity;

  for (const target of commonAngles) {
    const diff = Math.min(angleDistance(angle, target), angleDistance(angle, target + Math.PI));
    if (diff < bestDistance) {
      bestAngle = target;
      bestDistance = diff;
    }
  }

  return bestDistance < Math.PI / 20 ? bestAngle : angle;
}

function fittedLine(points) {
  const mean = points.reduce(
    (sum, point) => ({ x: sum.x + point.x / points.length, y: sum.y + point.y / points.length }),
    { x: 0, y: 0 }
  );
  let sxx = 0;
  let syy = 0;
  let sxy = 0;

  for (const point of points) {
    const dx = point.x - mean.x;
    const dy = point.y - mean.y;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }

  const fallback = points.length > 1
    ? Math.atan2(points[points.length - 1].y - points[0].y, points[points.length - 1].x - points[0].x)
    : 0;
  const angle = Math.abs(sxx - syy) + Math.abs(sxy) < 0.001
    ? fallback
    : 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const snappedAngle = snapLineAngle(angle);
  const dir = { x: Math.cos(snappedAngle), y: Math.sin(snappedAngle) };
  let minT = Infinity;
  let maxT = -Infinity;

  for (const point of points) {
    const t = (point.x - mean.x) * dir.x + (point.y - mean.y) * dir.y;
    minT = Math.min(minT, t);
    maxT = Math.max(maxT, t);
  }

  let start = { x: mean.x + dir.x * minT, y: mean.y + dir.y * minT };
  let end = { x: mean.x + dir.x * maxT, y: mean.y + dir.y * maxT };

  if (
    distance(points[0], end) + distance(points[points.length - 1], start) <
    distance(points[0], start) + distance(points[points.length - 1], end)
  ) {
    [start, end] = [end, start];
  }

  return { start, end, dir, origin: mean };
}

function perpendicularDistance(point, line) {
  const dx = point.x - line.origin.x;
  const dy = point.y - line.origin.y;
  return Math.abs(dx * line.dir.y - dy * line.dir.x);
}

function lineCandidate(points, box, totalLen) {
  if (points.length < 3) return null;
  const direct = distance(points[0], points[points.length - 1]);
  if (direct < 18 || totalLen < 20) return null;

  const line = fittedLine(points);
  const deviations = points.map(point => perpendicularDistance(point, line));
  const meanDeviation = deviations.reduce((sum, value) => sum + value, 0) / deviations.length;
  const maxDeviation = Math.max(...deviations);
  const wobble = totalLen / Math.max(1, direct);
  const meanRatio = meanDeviation / Math.max(1, box.diag);
  const maxRatio = maxDeviation / Math.max(1, box.diag);
  const confidence = clamp(1.18 - (wobble - 1) * 0.88 - meanRatio * 4.5 - maxRatio * 1.65, 0, 1);

  if (wobble > 1.75 || meanRatio > 0.095 || maxRatio > 0.24 || confidence < 0.42) return null;

  return {
    type: 'line',
    points: [line.start.x, line.start.y, line.end.x, line.end.y],
    label: 'line',
    confidence,
  };
}

// Angle at B between A-B-C, in degrees (0..180)
function angleAt(a, b, c) {
  const ba = { x: a.x - b.x, y: a.y - b.y };
  const bc = { x: c.x - b.x, y: c.y - b.y };
  const dot = ba.x * bc.x + ba.y * bc.y;
  const magBA = Math.hypot(ba.x, ba.y);
  const magBC = Math.hypot(bc.x, bc.y);
  if (magBA < 0.001 || magBC < 0.001) return 0;
  const cos = dot / (magBA * magBC);
  return Math.acos(Math.max(-1, Math.min(1, cos))) * (180 / Math.PI);
}

// Is the path closed? (forgiving)
function isClosed(points, threshold) {
  if (points.length < 4) return false;
  return distance(points[0], points[points.length - 1]) < threshold;
}

function angleSweep(points, center) {
  if (points.length < 3) return { signed: 0, total: 0 };
  let previous = Math.atan2(points[0].y - center.y, points[0].x - center.x);
  let signed = 0;
  let total = 0;

  for (let i = 1; i < points.length; i++) {
    const next = Math.atan2(points[i].y - center.y, points[i].x - center.x);
    const delta = Math.atan2(Math.sin(next - previous), Math.cos(next - previous));
    signed += delta;
    total += Math.abs(delta);
    previous = next;
  }

  return { signed: Math.abs(signed), total };
}

function circleCandidate(points, box, totalLen, closed) {
  if (points.length < 10) return null;
  const roundness = Math.min(box.width, box.height) / Math.max(box.width, box.height, 1);
  if (roundness < 0.5) return null;

  const center = { x: box.cx, y: box.cy };
  const radii = points.map(p => distance(p, center));
  const avg = radii.reduce((a, b) => a + b, 0) / radii.length;
  if (avg < 10) return null;

  const radialError = radii.reduce((sum, r) => sum + Math.abs(r - avg), 0) / radii.length / avg;
  const sweep = angleSweep(points, center);
  const closure = distance(points[0], points[points.length - 1]) / Math.max(1, box.diag);
  const circumferenceRatio = totalLen / Math.max(1, 2 * Math.PI * avg);
  const almostLoop = sweep.signed > Math.PI * 1.35 || sweep.total > Math.PI * 1.65;

  if (!closed && (!almostLoop || closure > 0.48)) return null;
  if (radialError > 0.36 || circumferenceRatio < 0.48 || circumferenceRatio > 1.82) return null;

  const confidence = clamp(
    1.1 - radialError * 1.65 - Math.abs(1 - circumferenceRatio) * 0.22 - Math.max(0, 0.72 - roundness) * 0.9 - closure * 0.18,
    0,
    1
  );

  if (confidence < 0.38) return null;

  return {
    type: 'circle',
    x: box.cx,
    y: box.cy,
    radius: Math.max(10, avg),
    label: 'circle',
    confidence,
    quality: radialError,
    roundness,
  };
}

// Find corners by angle deviation, using a wider window so air wobble is ignored.
function findCorners(points, minAngle = 25) {
  const corners = [];
  const step = Math.max(2, Math.floor(points.length / 32));
  const totalLen = pathLength(points);

  if (points.length > step * 2 + 1 && distance(points[0], points[points.length - 1]) < Math.max(16, totalLen / 20)) {
    const ang = angleAt(points[points.length - 1 - step], points[0], points[step]);
    if (ang < 160 - minAngle) corners.push(points[0]);
  }

  for (let i = step; i < points.length - step; i++) {
    const ang = angleAt(points[i - step], points[i], points[i + step]);
    if (ang < 160 - minAngle) corners.push(points[i]);
  }

  const merged = [];
  const mergeDist = Math.max(14, totalLen / 24);
  for (const c of corners) {
    if (!merged.some(m => distance(m, c) < mergeDist)) merged.push(c);
  }
  return merged;
}

function rectangleFromBox(box, forceSquare) {
  const size = Math.max(box.width, box.height);
  if (forceSquare) {
    return {
      type: 'rectangle',
      x: box.cx - size / 2,
      y: box.cy - size / 2,
      width: size,
      height: size,
      label: 'square',
    };
  }
  return {
    type: 'rectangle',
    x: box.minX,
    y: box.minY,
    width: Math.max(15, box.width),
    height: Math.max(15, box.height),
    label: 'rectangle',
  };
}

function lowSamplePolygon(points, box, closedThreshold) {
  if (points.length > 8 || distance(points[0], points[points.length - 1]) > closedThreshold) return null;
  const vertices = distance(points[0], points[points.length - 1]) < closedThreshold
    ? points.slice(0, -1)
    : points;

  if (vertices.length === 3) {
    return {
      type: 'triangle',
      points: vertices.flatMap(p => [p.x, p.y]),
      label: 'triangle',
    };
  }

  if (vertices.length === 4 || vertices.length === 5) {
    const ratio = Math.min(box.width, box.height) / Math.max(box.width, box.height, 1);
    return rectangleFromBox(box, ratio > 0.7);
  }

  return null;
}

export function recognizeShape(rawPoints, options = {}) {
  if (!rawPoints || rawPoints.length < 3) return null;
  const smartPen = Boolean(options.smartPen);

  const box = bounds(rawPoints);
  if (box.diag < 20) return null;

  const totalLen = pathLength(rawPoints);
  const closedThreshold = Math.max(14, box.diag * 0.18);
  const closed = isClosed(rawPoints, closedThreshold);
  const corners = findCorners(rawPoints, 30);
  const circle = circleCandidate(rawPoints, box, totalLen, closed);
  const line = lineCandidate(rawPoints, box, totalLen);
  const simplePolygon = lowSamplePolygon(rawPoints, box, closedThreshold);

  if (!closed) {
    if (
      circle &&
      circle.confidence > (smartPen ? 0.68 : 0.55) &&
      corners.length <= 3 &&
      (circle.roundness > 0.72 || circle.confidence > 0.84)
    ) return circle;
    if (line && line.confidence > (smartPen ? 0.72 : 0.44)) return line;
    return null;
  }

  if (!smartPen && simplePolygon) return simplePolygon;

  if (circle && corners.length <= 3 && (circle.roundness > 0.72 || circle.confidence > 0.84)) return circle;

  if (smartPen) {
    return circle && circle.confidence > 0.78 && circle.quality < 0.28 && circle.roundness > 0.66 ? circle : null;
  }

  if (corners.length === 3) {
    return {
      type: 'triangle',
      points: corners.flatMap(p => [p.x, p.y]),
      label: 'triangle',
    };
  }

  if (corners.length === 2 && totalLen / box.diag < 2.2) {
    const third = {
      x: box.cx + (box.cx - (corners[0].x + corners[1].x) / 2),
      y: box.cy + (box.cy - (corners[0].y + corners[1].y) / 2),
    };
    return {
      type: 'triangle',
      points: [corners[0].x, corners[0].y, corners[1].x, corners[1].y, third.x, third.y],
      label: 'triangle',
    };
  }

  if (corners.length === 4 || corners.length === 5) {
    const ratio = Math.min(box.width, box.height) / Math.max(box.width, box.height, 1);
    return rectangleFromBox(box, ratio > 0.7);
  }

  if (corners.length >= 3 && corners.length <= 6) {
    const ratio = Math.min(box.width, box.height) / Math.max(box.width, box.height, 1);
    return rectangleFromBox(box, ratio > 0.65);
  }

  if (circle && (corners.length > 6 || circle.confidence > 0.84)) return circle;

  return null;
}
