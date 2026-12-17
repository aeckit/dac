function rotatePoint(
  x: number,
  y: number,
  cx: number,
  cy: number,
  cos: number,
  sin: number
): [number, number] {
  const dx = x - cx;
  const dy = y - cy;
  return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
}

export function getPrimitiveAnchor(shape: any): [number, number] {
  if (shape.cx !== undefined && shape.cy !== undefined) {
    return [Number(shape.cx), Number(shape.cy)];
  }
  if (
    shape.x1 !== undefined &&
    shape.y1 !== undefined &&
    shape.x2 !== undefined &&
    shape.y2 !== undefined
  ) {
    return [
      (Number(shape.x1) + Number(shape.x2)) / 2,
      (Number(shape.y1) + Number(shape.y2)) / 2,
    ];
  }
  if (Array.isArray(shape.points) && shape.points.length > 0) {
    let sumX = 0;
    let sumY = 0;
    for (const pt of shape.points) {
      sumX += Number(pt[0]);
      sumY += Number(pt[1]);
    }
    return [sumX / shape.points.length, sumY / shape.points.length];
  }
  if (shape.x !== undefined && shape.y !== undefined) {
    return [Number(shape.x), Number(shape.y)];
  }
  return [0, 0];
}

export function translatePrimitive(shape: any, dx: number, dy: number): any {
  const cloned = JSON.parse(JSON.stringify(shape));
  if (cloned.x !== undefined) cloned.x = Number(cloned.x) + dx;
  if (cloned.y !== undefined) cloned.y = Number(cloned.y) + dy;
  if (cloned.x1 !== undefined) cloned.x1 = Number(cloned.x1) + dx;
  if (cloned.y1 !== undefined) cloned.y1 = Number(cloned.y1) + dy;
  if (cloned.x2 !== undefined) cloned.x2 = Number(cloned.x2) + dx;
  if (cloned.y2 !== undefined) cloned.y2 = Number(cloned.y2) + dy;
  if (cloned.cx !== undefined) cloned.cx = Number(cloned.cx) + dx;
  if (cloned.cy !== undefined) cloned.cy = Number(cloned.cy) + dy;
  if (Array.isArray(cloned.points)) {
    cloned.points = cloned.points.map((pt: [number, number]) => [
      Number(pt[0]) + dx,
      Number(pt[1]) + dy,
    ]);
  }
  return cloned;
}

export function rotatePrimitiveAround(
  shape: any,
  cx: number,
  cy: number,
  angleDeg: number,
  rotateItems: boolean
): any {
  if (angleDeg === 0) return JSON.parse(JSON.stringify(shape));

  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  if (!rotateItems) {
    const [ax, ay] = getPrimitiveAnchor(shape);
    const [nx, ny] = rotatePoint(ax, ay, cx, cy, cos, sin);
    return translatePrimitive(shape, nx - ax, ny - ay);
  }

  const cloned = JSON.parse(JSON.stringify(shape));
  const pairs: [string, string][] = [
    ['x', 'y'],
    ['x1', 'y1'],
    ['x2', 'y2'],
    ['cx', 'cy'],
  ];

  for (const [kx, ky] of pairs) {
    if (cloned[kx] !== undefined && cloned[ky] !== undefined) {
      const [nx, ny] = rotatePoint(Number(cloned[kx]), Number(cloned[ky]), cx, cy, cos, sin);
      cloned[kx] = nx;
      cloned[ky] = ny;
    }
  }

  if (cloned.dx !== undefined && cloned.dy !== undefined) {
    const vx = Number(cloned.dx);
    const vy = Number(cloned.dy);
    cloned.dx = vx * cos - vy * sin;
    cloned.dy = vx * sin + vy * cos;
  }

  if (Array.isArray(cloned.points)) {
    cloned.points = cloned.points.map((pt: [number, number]) =>
      rotatePoint(Number(pt[0]), Number(pt[1]), cx, cy, cos, sin)
    );
  } else if (cloned.type === 'CAD::Shape::Arc' || cloned.type === 'Arc') {
    cloned.startAngle = Number(cloned.startAngle ?? 0) + angleDeg;
    cloned.endAngle = Number(cloned.endAngle ?? 90) + angleDeg;
  } else if (cloned.type === 'CAD::Annotation::ArcText' || cloned.type === 'ArcText') {
    cloned.centerAngle = Number(cloned.centerAngle ?? 90) + angleDeg;
  } else if (
    cloned.type !== 'CAD::Shape::Line' &&
    cloned.type !== 'Line' &&
    cloned.type !== 'CAD::Shape::Circle' &&
    cloned.type !== 'Circle'
  ) {
    cloned.rotation = Number(cloned.rotation ?? 0) + angleDeg;
  }

  return cloned;
}

/**
 * Mirrors a solved primitive across a vertical line `x = axisValue` ('x')
 * or a horizontal line `y = axisValue` ('y'), preserving valid arc sweep & rectangle origin.
 */
export function mirrorPrimitive(
  shape: any,
  axis: 'x' | 'y',
  axisValue = 0
): any {
  const cloned = JSON.parse(JSON.stringify(shape));
  const flipX = (v: number) => 2 * axisValue - v;
  const flipY = (v: number) => 2 * axisValue - v;

  if (axis === 'x') {
    if (cloned.type === 'CAD::Shape::Rectangle' || cloned.type === 'Rectangle') {
      const x = Number(cloned.x ?? 0);
      const w = Number(cloned.width ?? 0);
      cloned.x = flipX(x + w);
      if (cloned.rotation !== undefined) cloned.rotation = -Number(cloned.rotation);
      return cloned;
    }
    if (cloned.x !== undefined) cloned.x = flipX(Number(cloned.x));
    if (cloned.x1 !== undefined) cloned.x1 = flipX(Number(cloned.x1));
    if (cloned.x2 !== undefined) cloned.x2 = flipX(Number(cloned.x2));
    if (cloned.cx !== undefined) cloned.cx = flipX(Number(cloned.cx));
    if (cloned.dx !== undefined) cloned.dx = -Number(cloned.dx);
    if (Array.isArray(cloned.points)) {
      cloned.points = cloned.points.map((pt: [number, number]) => [
        flipX(Number(pt[0])),
        Number(pt[1]),
      ]);
    }
    if (cloned.type === 'CAD::Shape::Arc' || cloned.type === 'Arc') {
      cloned.startAngle = 180 - Number(cloned.startAngle ?? 0);
      cloned.endAngle = 180 - Number(cloned.endAngle ?? 90);
      cloned.sweepDirection = cloned.sweepDirection === 'cw' ? 'ccw' : 'cw';
    } else if (cloned.type === 'CAD::Annotation::ArcText' || cloned.type === 'ArcText') {
      cloned.centerAngle = 180 - Number(cloned.centerAngle ?? 90);
      cloned.direction = cloned.direction === 'ccw' ? 'cw' : 'ccw';
    }
    return cloned;
  }

  // axis === 'y'
  if (cloned.type === 'CAD::Shape::Rectangle' || cloned.type === 'Rectangle') {
    const y = Number(cloned.y ?? 0);
    const h = Number(cloned.height ?? 0);
    cloned.y = flipY(y + h);
    if (cloned.rotation !== undefined) cloned.rotation = -Number(cloned.rotation);
    return cloned;
  }
  if (cloned.y !== undefined) cloned.y = flipY(Number(cloned.y));
  if (cloned.y1 !== undefined) cloned.y1 = flipY(Number(cloned.y1));
  if (cloned.y2 !== undefined) cloned.y2 = flipY(Number(cloned.y2));
  if (cloned.cy !== undefined) cloned.cy = flipY(Number(cloned.cy));
  if (cloned.dy !== undefined) cloned.dy = -Number(cloned.dy);
  if (Array.isArray(cloned.points)) {
    cloned.points = cloned.points.map((pt: [number, number]) => [
      Number(pt[0]),
      flipY(Number(pt[1])),
    ]);
  }
  if (cloned.type === 'CAD::Shape::Arc' || cloned.type === 'Arc') {
    cloned.startAngle = -Number(cloned.startAngle ?? 0);
    cloned.endAngle = -Number(cloned.endAngle ?? 90);
    cloned.sweepDirection = cloned.sweepDirection === 'cw' ? 'ccw' : 'cw';
  } else if (cloned.type === 'CAD::Annotation::ArcText' || cloned.type === 'ArcText') {
    cloned.centerAngle = -Number(cloned.centerAngle ?? 90);
    cloned.direction = cloned.direction === 'ccw' ? 'cw' : 'ccw';
  }
  return cloned;
}
