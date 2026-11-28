import { describe, expect, it } from 'vitest';
import { FURNITURE_SPECS, LEVELS } from '../src/levels/levelData';
import { validateDoors, validateFurnitureOrientations, validateLevel } from '../src/levels/levelValidator';

describe('Campaign Levels Validation', () => {
  it('defines 12 unique sequential levels', () => {
    expect(LEVELS).toHaveLength(12);
    LEVELS.forEach((lvl, idx) => {
      expect(lvl.index).toBe(idx);
      expect(lvl.id).toBe(idx + 1);
      expect(lvl.titleRu.length).toBeGreaterThan(2);
      expect(lvl.titleEn.length).toBeGreaterThan(2);
    });
  });

  it('passes strict geometric validation on every level', () => {
    for (const lvl of LEVELS) {
      const errors = validateLevel(lvl, FURNITURE_SPECS);
      expect(errors, `Level ${lvl.id} (${lvl.titleRu}) errors:\n${errors.join('\n')}`).toEqual([]);
    }
  });

  it('ensures no directional furniture faces a wall or out of bounds', () => {
    for (const lvl of LEVELS) {
      const errors = validateFurnitureOrientations(lvl, FURNITURE_SPECS);
      expect(errors, `Level ${lvl.id} (${lvl.titleRu}) orientation errors:\n${errors.join('\n')}`).toEqual([]);
    }
  });

  it('ensures every door fits its jamb, swing arc, and avoids wall/door intersections', () => {
    for (const lvl of LEVELS) {
      const errors = validateDoors(lvl);
      expect(errors, `Level ${lvl.id} (${lvl.titleRu}) door errors:\n${errors.join('\n')}`).toEqual([]);
    }
  });

  it('structures Level 1 as a progressive 3-piece tutorial (drag then 90° rotate)', () => {
    const tut = LEVELS[0];
    expect(tut.furniture).toHaveLength(3);
    const [table, bed, chair] = tut.furniture;
    expect(table.id).toBe('table_1');
    expect(table.startAngleDeg).toBe(table.targetAngleDeg);
    expect(bed.id).toBe('bed_1');
    expect((bed.startAngleDeg + 90) % 360).toBe(bed.targetAngleDeg);
    expect(chair.id).toBe('chair_1');
    expect((chair.startAngleDeg + 90) % 360).toBe(chair.targetAngleDeg);
  });
});
