interface GravelTileUnitGeometry {
  polygons: [number, number][][];
  dots: [number, number][];
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function torusDistance(ax: number, ay: number, bx: number, by: number): number {
  let dx = Math.abs(ax - bx);
  if (dx > 0.5) dx = 1 - dx;
  let dy = Math.abs(ay - by);
  if (dy > 0.5) dy = 1 - dy;
  return Math.hypot(dx, dy);
}

function buildToroidalGravelTile(): GravelTileUnitGeometry {
  const rand = mulberry32(4219);
  const placed: Array<{ cx: number; cy: number; r: number; pts: [number, number][] }> = [];

  // Varied crushed aggregate: large, medium, and small angular stone chips
  const radiiTargets = [
    ...Array.from({ length: 10 }, () => 0.082 + rand() * 0.022),
    ...Array.from({ length: 16 }, () => 0.056 + rand() * 0.02),
    ...Array.from({ length: 18 }, () => 0.032 + rand() * 0.018),
  ];

  for (const r of radiiTargets) {
    for (let tries = 0; tries < 400; tries++) {
      const cx = rand();
      const cy = rand();
      const collides = placed.some(
        (s) => torusDistance(cx, cy, s.cx, s.cy) < (r + s.r) * 1.18 + 0.012
      );
      if (collides) continue;

      const sides = r > 0.07 ? 6 : r > 0.045 ? 5 : 4;
      const baseAngle = rand() * Math.PI * 2;
      const aspect = 0.72 + rand() * 0.35;
      const pts: [number, number][] = [];

      for (let i = 0; i < sides; i++) {
        const angle = baseAngle + (i / sides) * Math.PI * 2 + (rand() - 0.5) * 0.35;
        const rr = r * (0.78 + rand() * 0.32);
        const lx = Math.cos(angle - baseAngle) * rr;
        const ly = Math.sin(angle - baseAngle) * rr * aspect;
        const px = cx + lx * Math.cos(baseAngle) - ly * Math.sin(baseAngle);
        const py = cy + lx * Math.sin(baseAngle) + ly * Math.cos(baseAngle);
        pts.push([px, py]);
      }

      placed.push({ cx, cy, r, pts });
      break;
    }
  }

  // Wrap any polygon crossing tile boundaries onto opposite edges/corners so seams disappear
  const polygons: [number, number][][] = [];
  for (const stone of placed) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [px, py] of stone.pts) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }

    const dxShifts = [0];
    if (minX < 0) dxShifts.push(1);
    if (maxX > 1) dxShifts.push(-1);

    const dyShifts = [0];
    if (minY < 0) dyShifts.push(1);
    if (maxY > 1) dyShifts.push(-1);

    for (const dx of dxShifts) {
      for (const dy of dyShifts) {
        polygons.push(stone.pts.map(([px, py]) => [px + dx, py + dy]));
      }
    }
  }

  // Fine sand/grit specks scattered into remaining voids
  const dots: [number, number][] = [];
  for (let i = 0; i < 200 && dots.length < 18; i++) {
    const cx = rand();
    const cy = rand();
    if (cx < 0.02 || cx > 0.98 || cy < 0.02 || cy > 0.98) continue;
    const nearStone = placed.some(
      (s) => torusDistance(cx, cy, s.cx, s.cy) < s.r * 1.15 + 0.02
    );
    if (nearStone) continue;
    const nearDot = dots.some((d) => torusDistance(cx, cy, d[0], d[1]) < 0.08);
    if (nearDot) continue;
    dots.push([cx, cy]);
  }

  return { polygons, dots };
}

let cachedGravelTile: GravelTileUnitGeometry | null = null;

function getGravelTile(): GravelTileUnitGeometry {
  if (!cachedGravelTile) {
    cachedGravelTile = buildToroidalGravelTile();
  }
  return cachedGravelTile;
}

/**
 * Renders a seamless toroidal crushed-gravel `<pattern>` definition without grid seam artifacts.
 */
export function renderGravelPatternDef(id: string, tileSize: number, hatchStroke: number): string {
  const { polygons, dots } = getGravelTile();
  const fmt = (n: number) => Number(n.toFixed(4));

  const pathSegments = polygons
    .map((pts) =>
      pts
        .map(([px, py], idx) => `${idx === 0 ? 'M' : 'L'} ${fmt(tileSize * px)} ${fmt(tileSize * py)}`)
        .join(' ') + ' Z'
    )
    .join(' ');

  const dotR = fmt(hatchStroke * 1.15);
  const dotMarkup = dots
    .map(
      ([cx, cy]) =>
        `<circle cx="${fmt(tileSize * cx)}" cy="${fmt(tileSize * cy)}" r="${dotR}" fill="var(--cad-hatch)" stroke="none" />`
    )
    .join('\n        ');

  return `<pattern id="${id}" width="${tileSize}" height="${tileSize}" patternUnits="userSpaceOnUse">
        <path d="${pathSegments}" fill="none" class="cad-hatch" stroke-width="${hatchStroke}" stroke-linejoin="round" />
        ${dotMarkup}
      </pattern>`;
}
