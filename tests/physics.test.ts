import { beforeAll, describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels/levelData';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';

describe('PhysicsWorld Rug Gliding & Rotation', () => {
  beforeAll(async () => {
    await PhysicsWorld.ensureInitialized();
  });

  it('glides rugs freely across other rugs and interior walls and clamps inside outer bounds', () => {
    const pw = new PhysicsWorld();
    const level4 = LEVELS[3]; // Level 4: Kitchen <-> Bedroom with rug_1, rug_2 and narrow doorway
    pw.loadLevel(level4);

    const rug1 = level4.rugs[0];
    expect(pw.beginDrag(rug1.id, false)).toBe(true);

    // Drag rug_1 across rug_2 and through wall/doorway right onto its bedroom target
    pw.updateDragTarget(rug1.targetX, rug1.targetY);
    for (let i = 0; i < 60; i++) {
      pw.step(1 / 60);
    }

    const pose = pw.getItemPose(rug1.id);
    expect(pose).not.toBeNull();
    expect(Math.hypot(pose!.x - rug1.targetX, pose!.y - rug1.targetY)).toBeLessThan(0.15);

    // Dragging beyond outer apartment bounds must clamp cleanly inside bounds
    pw.updateDragTarget(50, -50);
    for (let i = 0; i < 60; i++) {
      pw.step(1 / 60);
    }
    const clampedPose = pw.getItemPose(rug1.id);
    expect(clampedPose).not.toBeNull();
    expect(clampedPose!.x).toBeLessThanOrEqual(level4.bounds.maxX - rug1.w * 0.5 + 0.05);
    expect(clampedPose!.y).toBeGreaterThanOrEqual(level4.bounds.minY + rug1.h * 0.5 - 0.05);

    pw.endDrag();
    pw.dispose();
  });

  it('rotates a long rug cleanly even when flush against an outer wall', () => {
    const pw = new PhysicsWorld();
    const level4 = LEVELS[3];
    pw.loadLevel(level4);

    let completed = 0;
    let blocked = 0;
    pw.setCallbacks({
      onRotateComplete: () => {
        completed += 1;
      },
      onRotateBlocked: () => {
        blocked += 1;
      },
    });

    const rug1 = level4.rugs[0]; // 3.0 x 1.0
    pw.setItemTransform(rug1.id, 0, level4.bounds.minY + rug1.h * 0.5, 0);
    expect(pw.rotateItemBy90(rug1.id, true)).toBe(true);

    for (let i = 0; i < 40; i++) {
      pw.step(1 / 60);
    }

    expect(completed).toBe(1);
    expect(blocked).toBe(0);

    const pose = pw.getItemPose(rug1.id);
    expect(pose).not.toBeNull();
    expect(Math.abs(Math.abs(pose!.angle) - Math.PI * 0.5)).toBeLessThan(0.1);
    expect(pose!.y).toBeGreaterThanOrEqual(level4.bounds.minY + rug1.w * 0.5 - 0.05);

    pw.dispose();
  });
});
