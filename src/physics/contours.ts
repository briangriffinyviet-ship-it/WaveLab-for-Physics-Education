export interface ContourSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface Point {
  x: number;
  y: number;
}

function interpolate(
  ax: number,
  ay: number,
  av: number,
  bx: number,
  by: number,
  bv: number,
  level: number,
): Point {
  const delta = bv - av;
  const t = Math.abs(delta) < 1e-30 ? 0.5 : (level - av) / delta;
  const clamped = Math.min(1, Math.max(0, t));
  return { x: ax + (bx - ax) * clamped, y: ay + (by - ay) * clamped };
}

/**
 * Marching-squares contour extraction in world coordinates.
 *
 * `values` is row-major, length nx * ny, with iy increasing towards yMax.
 * Samples are treated as cell centres of the rectangle, matching the point
 * field grid used by the renderer.
 */
export function marchingSquares(
  values: ArrayLike<number>,
  nx: number,
  ny: number,
  level: number,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
): ContourSegment[] {
  const segments: ContourSegment[] = [];
  if (nx < 2 || ny < 2 || values.length < nx * ny) return segments;

  const xAt = (ix: number) => xMin + ((ix + 0.5) / nx) * (xMax - xMin);
  const yAt = (iy: number) => yMin + ((iy + 0.5) / ny) * (yMax - yMin);

  for (let iy = 0; iy < ny - 1; iy++) {
    for (let ix = 0; ix < nx - 1; ix++) {
      const i00 = iy * nx + ix;
      const i10 = i00 + 1;
      const i01 = i00 + nx;
      const i11 = i01 + 1;
      const v00 = values[i00];
      const v10 = values[i10];
      const v11 = values[i11];
      const v01 = values[i01];

      const x0 = xAt(ix);
      const x1 = xAt(ix + 1);
      const y0 = yAt(iy);
      const y1 = yAt(iy + 1);

      const points: Point[] = [];

      // bottom edge (00 -> 10)
      if ((v00 < level) !== (v10 < level)) {
        points.push(interpolate(x0, y0, v00, x1, y0, v10, level));
      }
      // right edge (10 -> 11)
      if ((v10 < level) !== (v11 < level)) {
        points.push(interpolate(x1, y0, v10, x1, y1, v11, level));
      }
      // top edge (11 -> 01)
      if ((v11 < level) !== (v01 < level)) {
        points.push(interpolate(x1, y1, v11, x0, y1, v01, level));
      }
      // left edge (01 -> 00)
      if ((v01 < level) !== (v00 < level)) {
        points.push(interpolate(x0, y1, v01, x0, y0, v00, level));
      }

      if (points.length === 2) {
        segments.push({
          x1: points[0].x,
          y1: points[0].y,
          x2: points[1].x,
          y2: points[1].y,
        });
      } else if (points.length === 4) {
        // Ambiguous saddle: connect opposite edge pairs to avoid crossing.
        segments.push({
          x1: points[0].x,
          y1: points[0].y,
          x2: points[1].x,
          y2: points[1].y,
        });
        segments.push({
          x1: points[2].x,
          y1: points[2].y,
          x2: points[3].x,
          y2: points[3].y,
        });
      }
    }
  }

  return segments;
}

/** Build the contour levels 2*pi*n (antinodal) or (2n+1)*pi (nodal). */
export function phaseDifferenceLevels(
  minValue: number,
  maxValue: number,
  kind: 'node' | 'antinode',
  maxLevelsPerKind = 16,
): number[] {
  if (!Number.isFinite(minValue) || !Number.isFinite(maxValue) || maxValue < minValue) {
    return [];
  }
  const step = Math.PI * 2;
  const offset = kind === 'node' ? Math.PI : 0;
  const startN = Math.ceil((minValue - offset) / step);
  const endN = Math.floor((maxValue - offset) / step);
  if (endN < startN) return [];

  let ns: number[] = [];
  for (let n = startN; n <= endN; n++) {
    const level = n * step + offset;
    if (level >= minValue && level <= maxValue) ns.push(n);
  }
  if (ns.length > maxLevelsPerKind) {
    // Keep the levels nearest zero, where the central fringe geometry lives.
    ns = ns
      .slice()
      .sort((a, b) => Math.abs(a) - Math.abs(b))
      .slice(0, maxLevelsPerKind)
      .sort((a, b) => a - b);
  }
  return ns.map((n) => n * step + offset);
}
