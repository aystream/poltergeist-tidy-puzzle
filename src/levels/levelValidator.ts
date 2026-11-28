import { AngleDeg, FurnitureSpec, FurnitureType, LevelDef } from '../types';

export interface AxisBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function getOrientedDims(w: number, h: number, angleDeg: AngleDeg): { w: number; h: number } {
  if (angleDeg === 90 || angleDeg === 270) {
    return { w: h, h: w };
  }
  return { w, h };
}

export function boxesOverlap(a: AxisBox, b: AxisBox, margin = 0.02): boolean {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  const minDx = (a.w + b.w) * 0.5 - margin;
  const minDy = (a.h + b.h) * 0.5 - margin;
  return dx < minDx && dy < minDy;
}

export function boxInsideBounds(box: AxisBox, bounds: LevelDef['bounds'], tolerance = 0.02): boolean {
  const hw = box.w * 0.5;
  const hh = box.h * 0.5;
  return (
    box.x - hw >= bounds.minX - tolerance &&
    box.x + hw <= bounds.maxX + tolerance &&
    box.y - hh >= bounds.minY - tolerance &&
    box.y + hh <= bounds.maxY + tolerance
  );
}

export function pointInsideAnyRoom(x: number, y: number, level: LevelDef): boolean {
  return level.rooms.some(
    (r) =>
      x >= r.x - r.w * 0.5 - 0.05 &&
      x <= r.x + r.w * 0.5 + 0.05 &&
      y >= r.y - r.h * 0.5 - 0.05 &&
      y <= r.y + r.h * 0.5 + 0.05
  );
}

const DIRECTIONAL_WALL_ACCESS_TYPES = new Set<FurnitureType>([
  'wardrobe',
  'kitchen_sink',
  'fridge',
  'bath_sink',
  'toilet',
  'chair',
  'sofa',
  'tv_stand',
  'bookshelf',
  'desk',
]);

function getFrontVector(angleDeg: AngleDeg): { fx: number; fy: number } {
  switch (angleDeg) {
    case 90:
      return { fx: -1, fy: 0 };
    case 180:
      return { fx: 0, fy: -1 };
    case 270:
      return { fx: 1, fy: 0 };
    default:
      return { fx: 0, fy: 1 };
  }
}

export function validateFurnitureOrientations(
  level: LevelDef,
  specs: Record<FurnitureType, FurnitureSpec>
): string[] {
  const errors: string[] = [];

  for (const item of level.furniture) {
    if (!DIRECTIONAL_WALL_ACCESS_TYPES.has(item.type)) continue;
    const spec = specs[item.type];
    if (!spec) continue;

    const { fx, fy } = getFrontVector(item.targetAngleDeg);
    const frontHalfExtent = spec.h * 0.5;
    const px = item.targetX + fx * (frontHalfExtent + 0.32);
    const py = item.targetY + fy * (frontHalfExtent + 0.32);

    if (
      px < level.bounds.minX ||
      px > level.bounds.maxX ||
      py < level.bounds.minY ||
      py > level.bounds.maxY
    ) {
      errors.push(
        `Level ${level.id}: target "${item.id}" (${item.type}, angle=${item.targetAngleDeg}) front faces out of bounds at (${px.toFixed(2)}, ${py.toFixed(2)})`
      );
      continue;
    }

    for (let wi = 0; wi < level.walls.length; wi++) {
      const w = level.walls[wi];
      if (
        px >= w.x - w.w * 0.5 - 0.01 &&
        px <= w.x + w.w * 0.5 + 0.01 &&
        py >= w.y - w.h * 0.5 - 0.01 &&
        py <= w.y + w.h * 0.5 + 0.01
      ) {
        errors.push(
          `Level ${level.id}: target "${item.id}" (${item.type}, angle=${item.targetAngleDeg}) front faces into wall #${wi}`
        );
      }
    }
  }

  return errors;
}

function pointHitsWall(px: number, py: number, level: LevelDef, pad: number): string | null {
  for (let i = 0; i < level.walls.length; i++) {
    const w = level.walls[i];
    if (
      Math.abs(px - w.x) < w.w * 0.5 + pad &&
      Math.abs(py - w.y) < w.h * 0.5 + pad
    ) {
      return `wall[${i}] at (${w.x}, ${w.y}, ${w.w}x${w.h})`;
    }
  }
  return null;
}

export function validateDoors(level: LevelDef): string[] {
  const errors: string[] = [];
  const closedBoxes: Array<{ id: string; box: AxisBox }> = [];

  for (const door of level.doors) {
    if (door.length > 1.85) {
      errors.push(
        `Level ${level.id}: door "${door.id}" length ${door.length.toFixed(2)}m exceeds max 1.85m`
      );
    }

    let minWallDist = Infinity;
    for (const w of level.walls) {
      const dx = Math.max(w.x - w.w * 0.5 - door.hingeX, 0, door.hingeX - (w.x + w.w * 0.5));
      const dy = Math.max(w.y - w.h * 0.5 - door.hingeY, 0, door.hingeY - (w.y + w.h * 0.5));
      minWallDist = Math.min(minWallDist, Math.hypot(dx, dy));
    }
    if (minWallDist > 0.30) {
      errors.push(
        `Level ${level.id}: door "${door.id}" hinge (${door.hingeX}, ${door.hingeY}) is ${minWallDist.toFixed(2)}m from nearest wall (max 0.30m)`
      );
    }

    const pad = door.thickness * 0.35;
    const closedSamples = 9;
    for (let s = 0; s < closedSamples; s++) {
      const t = 0.16 + ((0.98 - 0.16) * s) / (closedSamples - 1);
      const px = door.hingeX + Math.cos(door.restAngle) * (t * door.length);
      const py = door.hingeY + Math.sin(door.restAngle) * (t * door.length);
      if (
        px - pad < level.bounds.minX ||
        px + pad > level.bounds.maxX ||
        py - pad < level.bounds.minY ||
        py + pad > level.bounds.maxY
      ) {
        errors.push(
          `Level ${level.id}: door "${door.id}" closed pose exits bounds at t=${t.toFixed(2)} (${px.toFixed(2)}, ${py.toFixed(2)})`
        );
        break;
      }
      const wallHit = pointHitsWall(px, py, level, pad);
      if (wallHit) {
        errors.push(
          `Level ${level.id}: door "${door.id}" closed pose intersects ${wallHit} at t=${t.toFixed(2)} (${px.toFixed(2)}, ${py.toFixed(2)})`
        );
        break;
      }
    }

    const angleSamples = 13;
    const radialSamples = 9;
    let arcFailed = false;
    for (let aIdx = 0; aIdx < angleSamples && !arcFailed; aIdx++) {
      const angle =
        door.minAngle + ((door.maxAngle - door.minAngle) * aIdx) / (angleSamples - 1);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      for (let rIdx = 0; rIdx < radialSamples; rIdx++) {
        const t = 0.24 + ((0.98 - 0.24) * rIdx) / (radialSamples - 1);
        const px = door.hingeX + cos * (t * door.length);
        const py = door.hingeY + sin * (t * door.length);
        if (
          px - pad < level.bounds.minX ||
          px + pad > level.bounds.maxX ||
          py - pad < level.bounds.minY ||
          py + pad > level.bounds.maxY
        ) {
          errors.push(
            `Level ${level.id}: door "${door.id}" swing arc exits bounds at angle=${angle.toFixed(2)} t=${t.toFixed(2)}`
          );
          arcFailed = true;
          break;
        }
        const wallHit = pointHitsWall(px, py, level, pad);
        if (wallHit) {
          errors.push(
            `Level ${level.id}: door "${door.id}" swing arc intersects ${wallHit} at angle=${angle.toFixed(2)} t=${t.toFixed(2)} (${px.toFixed(2)}, ${py.toFixed(2)})`
          );
          arcFailed = true;
          break;
        }
      }
    }

    const c = Math.cos(door.restAngle);
    const s = Math.sin(door.restAngle);
    const closedBox: AxisBox = {
      x: door.hingeX + 0.5 * door.length * c,
      y: door.hingeY + 0.5 * door.length * s,
      w: Math.abs(door.length * c) + Math.abs(door.thickness * s),
      h: Math.abs(door.length * s) + Math.abs(door.thickness * c),
    };
    for (const prev of closedBoxes) {
      if (boxesOverlap(prev.box, closedBox, 0.01)) {
        errors.push(
          `Level ${level.id}: closed doors "${prev.id}" and "${door.id}" overlap`
        );
      }
    }
    closedBoxes.push({ id: door.id, box: closedBox });
  }

  return errors;
}

export function validateLevel(
  level: LevelDef,
  specs: Record<FurnitureType, FurnitureSpec>
): string[] {
  const errors: string[] = [];

  if (level.rewardCoins <= 0) {
    errors.push(`Level ${level.id}: rewardCoins must be > 0`);
  }
  if (level.parTimeSec <= 0) {
    errors.push(`Level ${level.id}: parTimeSec must be > 0`);
  }
  if (level.rooms.length === 0) {
    errors.push(`Level ${level.id}: must have at least 1 room`);
  }
  if (level.furniture.length === 0) {
    errors.push(`Level ${level.id}: must have at least 1 furniture piece`);
  }

  const checkUnique = (ids: string[], label: string) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (!id || seen.has(id)) {
        errors.push(`Level ${level.id}: duplicate or empty ${label} id "${id}"`);
      }
      seen.add(id);
    }
  };

  checkUnique(
    level.rooms.map((r) => r.id),
    'room'
  );
  checkUnique(
    level.doors.map((d) => d.id),
    'door'
  );
  checkUnique(
    level.furniture.map((f) => f.id),
    'furniture'
  );
  checkUnique(
    level.rugs.map((r) => r.id),
    'rug'
  );

  for (const door of level.doors) {
    if (
      !Number.isFinite(door.hingeX) ||
      !Number.isFinite(door.hingeY) ||
      !Number.isFinite(door.length) ||
      door.length <= 0.1 ||
      !Number.isFinite(door.thickness) ||
      door.thickness <= 0.01
    ) {
      errors.push(`Level ${level.id}: door "${door.id}" has invalid dimensions`);
    }
  }

  const targetBoxes: { id: string; box: AxisBox }[] = [];
  const startBoxes: { id: string; box: AxisBox }[] = [];

  for (const item of level.furniture) {
    const spec = specs[item.type];
    if (!spec) {
      errors.push(`Level ${level.id}: unknown furniture type "${item.type}" on "${item.id}"`);
      continue;
    }

    const tDims = getOrientedDims(spec.w, spec.h, item.targetAngleDeg);
    const tBox: AxisBox = { x: item.targetX, y: item.targetY, w: tDims.w, h: tDims.h };

    if (!boxInsideBounds(tBox, level.bounds)) {
      errors.push(`Level ${level.id}: target "${item.id}" is outside bounds`);
    }
    if (!pointInsideAnyRoom(tBox.x, tBox.y, level)) {
      errors.push(`Level ${level.id}: target "${item.id}" center is outside all rooms`);
    }
    for (let wi = 0; wi < level.walls.length; wi++) {
      if (boxesOverlap(tBox, level.walls[wi], 0.005)) {
        errors.push(`Level ${level.id}: target "${item.id}" intersects wall #${wi}`);
      }
    }
    for (const prev of targetBoxes) {
      if (boxesOverlap(tBox, prev.box, 0.02)) {
        errors.push(`Level ${level.id}: target "${item.id}" overlaps "${prev.id}"`);
      }
    }
    targetBoxes.push({ id: item.id, box: tBox });

    const sDims = getOrientedDims(spec.w, spec.h, item.startAngleDeg);
    const sBox: AxisBox = { x: item.startX, y: item.startY, w: sDims.w, h: sDims.h };

    if (!boxInsideBounds(sBox, level.bounds)) {
      errors.push(`Level ${level.id}: start "${item.id}" is outside bounds`);
    }
    if (!pointInsideAnyRoom(sBox.x, sBox.y, level)) {
      errors.push(`Level ${level.id}: start "${item.id}" center is outside all rooms`);
    }
    for (let wi = 0; wi < level.walls.length; wi++) {
      if (boxesOverlap(sBox, level.walls[wi], 0.005)) {
        errors.push(`Level ${level.id}: start "${item.id}" intersects wall #${wi}`);
      }
    }
    for (const prev of startBoxes) {
      if (boxesOverlap(sBox, prev.box, 0.02)) {
        errors.push(`Level ${level.id}: start "${item.id}" overlaps "${prev.id}"`);
      }
    }
    startBoxes.push({ id: item.id, box: sBox });
  }

  const rugTargetBoxes: { id: string; box: AxisBox }[] = [];
  const rugStartBoxes: { id: string; box: AxisBox }[] = [];

  for (const rug of level.rugs) {
    const tDims = getOrientedDims(rug.w, rug.h, rug.targetAngleDeg);
    const tBox: AxisBox = { x: rug.targetX, y: rug.targetY, w: tDims.w, h: tDims.h };

    if (!boxInsideBounds(tBox, level.bounds)) {
      errors.push(`Level ${level.id}: rug target "${rug.id}" is outside bounds`);
    }
    if (!pointInsideAnyRoom(tBox.x, tBox.y, level)) {
      errors.push(`Level ${level.id}: rug target "${rug.id}" center is outside all rooms`);
    }
    for (let wi = 0; wi < level.walls.length; wi++) {
      if (boxesOverlap(tBox, level.walls[wi], 0.005)) {
        errors.push(`Level ${level.id}: rug target "${rug.id}" intersects wall #${wi}`);
      }
    }
    for (const prev of rugTargetBoxes) {
      if (boxesOverlap(tBox, prev.box, 0.02)) {
        errors.push(`Level ${level.id}: rug target "${rug.id}" overlaps "${prev.id}"`);
      }
    }
    rugTargetBoxes.push({ id: rug.id, box: tBox });

    const sDims = getOrientedDims(rug.w, rug.h, rug.startAngleDeg);
    const sBox: AxisBox = { x: rug.startX, y: rug.startY, w: sDims.w, h: sDims.h };

    if (!boxInsideBounds(sBox, level.bounds)) {
      errors.push(`Level ${level.id}: rug start "${rug.id}" is outside bounds`);
    }
    if (!pointInsideAnyRoom(sBox.x, sBox.y, level)) {
      errors.push(`Level ${level.id}: rug start "${rug.id}" center is outside all rooms`);
    }
    for (let wi = 0; wi < level.walls.length; wi++) {
      if (boxesOverlap(sBox, level.walls[wi], 0.005)) {
        errors.push(`Level ${level.id}: rug start "${rug.id}" intersects wall #${wi}`);
      }
    }
    for (const prev of rugStartBoxes) {
      if (boxesOverlap(sBox, prev.box, 0.02)) {
        errors.push(`Level ${level.id}: rug start "${rug.id}" overlaps "${prev.id}"`);
      }
    }
    rugStartBoxes.push({ id: rug.id, box: sBox });
  }

  errors.push(...validateFurnitureOrientations(level, specs));
  errors.push(...validateDoors(level));

  return errors;
}
