import RAPIER from '@dimforge/rapier2d-compat';
import { FURNITURE_SPECS } from '../levels/levelData';
import { AngleDeg, DoorDef, LevelDef } from '../types';

export const GROUP_WALL = 0x0001;
export const GROUP_FURNITURE = 0x0002;
export const GROUP_RUG = 0x0004;
export const GROUP_DOOR = 0x0008;

function makeInteractionGroups(membership: number, filter: number): number {
  return ((membership & 0xffff) << 16) | (filter & 0xffff);
}

const GROUPS_WALL = makeInteractionGroups(GROUP_WALL, 0xffff);
const GROUPS_FURNITURE = makeInteractionGroups(
  GROUP_FURNITURE,
  GROUP_WALL | GROUP_FURNITURE | GROUP_DOOR
);
const GROUPS_RUG = makeInteractionGroups(GROUP_RUG, 0);
const GROUPS_DOOR = makeInteractionGroups(
  GROUP_DOOR,
  GROUP_WALL | GROUP_FURNITURE | GROUP_DOOR
);
const GROUPS_PHANTOM = makeInteractionGroups(GROUP_FURNITURE, 0);

export interface PhysicsBodyEntry {
  id: string;
  kind: 'furniture' | 'rug';
  w: number;
  h: number;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  targetAngle: number;
  lastSafeAngle: number;
  rotateTimer: number;
  rotating: boolean;
  phantomLift: boolean;
  quickRotating: boolean;
  savedPos: { x: number; y: number };
  rotateStartPos: { x: number; y: number };
  rotateNudgeTarget: { x: number; y: number } | null;
}

export interface PhysicsDoorEntry {
  id: string;
  def: DoorDef;
  anchor: RAPIER.RigidBody;
  leaf: RAPIER.RigidBody;
  joint: RAPIER.RevoluteImpulseJoint;
  lastAngle: number;
}

export interface PhysicsCallbacks {
  onBump?: (id: string, intensity: number) => void;
  onDoorCreak?: (id: string, speed: number) => void;
  onRotateComplete?: (id: string, newAngleRad: number) => void;
  onRotateBlocked?: (id: string) => void;
}

export function normalizeAngle(angle: number): number {
  let a = angle % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

export function shortestAngleDiff(target: number, current: number): number {
  return normalizeAngle(target - current);
}

export function snapAngleTo90(angleRad: number): number {
  const step = Math.PI * 0.5;
  return normalizeAngle(Math.round(angleRad / step) * step);
}

export function degToRad(deg: AngleDeg): number {
  return normalizeAngle((deg * Math.PI) / 180);
}

export function radToNearestDeg(angleRad: number): AngleDeg {
  const deg = Math.round((angleRad * 180) / Math.PI / 90) * 90;
  const mod = ((deg % 360) + 360) % 360;
  if (mod === 90) return 90;
  if (mod === 180) return 180;
  if (mod === 270) return 270;
  return 0;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class PhysicsWorld {
  private static rapierReady: Promise<void> | null = null;
  private world: RAPIER.World | null = null;
  private entries = new Map<string, PhysicsBodyEntry>();
  private doorEntries = new Map<string, PhysicsDoorEntry>();
  private level: LevelDef | null = null;
  private activeId: string | null = null;
  private dragTarget: { x: number; y: number } | null = null;
  private bumpCooldown = 0;
  private doorCreakCooldown = 0;
  private callbacks: PhysicsCallbacks = {};

  static ensureInitialized(): Promise<void> {
    if (!PhysicsWorld.rapierReady) {
      PhysicsWorld.rapierReady = RAPIER.init();
    }
    return PhysicsWorld.rapierReady;
  }

  setCallbacks(callbacks: PhysicsCallbacks): void {
    this.callbacks = callbacks;
  }

  loadLevel(level: LevelDef): void {
    this.dispose();
    this.level = level;
    const world = new RAPIER.World({ x: 0, y: 0 });
    world.numSolverIterations = 8;
    world.numInternalPgsIterations = 2;
    world.maxCcdSubsteps = 2;
    this.world = world;

    // Build static walls
    for (const wall of level.walls) {
      const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(wall.x, wall.y));
      const col = RAPIER.ColliderDesc.cuboid(wall.w * 0.5, wall.h * 0.5)
        .setCollisionGroups(GROUPS_WALL)
        .setFriction(0.02)
        .setRestitution(0.0);
      world.createCollider(col, rb);
    }

    // Build hinged doors
    for (const door of level.doors) {
      const anchor = world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(door.hingeX, door.hingeY).setRotation(door.restAngle)
      );

      const cx = door.hingeX + Math.cos(door.restAngle) * door.length * 0.5;
      const cy = door.hingeY + Math.sin(door.restAngle) * door.length * 0.5;

      const leaf = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(cx, cy)
          .setRotation(door.restAngle)
          .setLinearDamping(4.0)
          .setAngularDamping(7.0)
          .setCanSleep(false)
      );

      // Trim the collider slightly away from the hinge pin so door blades never jam against their own frame jamb
      const hingeClearance = 0.24;
      const colliderLen = Math.max(0.3, door.length - hingeClearance);
      const leafCol = RAPIER.ColliderDesc.cuboid(colliderLen * 0.5, door.thickness * 0.45)
        .setTranslation(hingeClearance * 0.5, 0)
        .setCollisionGroups(GROUPS_DOOR)
        .setDensity(0.6)
        .setFriction(0.02)
        .setRestitution(0.0);
      world.createCollider(leafCol, leaf);

      const jointData = RAPIER.JointData.revolute({ x: 0, y: 0 }, { x: -door.length * 0.5, y: 0 });
      const joint = world.createImpulseJoint(
        jointData,
        anchor,
        leaf,
        true
      ) as RAPIER.RevoluteImpulseJoint;

      joint.setContactsEnabled(false);
      joint.setLimits(door.minAngle - door.restAngle, door.maxAngle - door.restAngle);
      joint.configureMotorPosition(0, 10, 3.5);
      joint.setMotorMaxForce(2.4);

      this.doorEntries.set(door.id, {
        id: door.id,
        def: door,
        anchor,
        leaf,
        joint,
        lastAngle: door.restAngle,
      });
    }

    // Build furniture pieces (initially Fixed until grabbed)
    for (const item of level.furniture) {
      const spec = FURNITURE_SPECS[item.type];
      const rad = degToRad(item.startAngleDeg);
      this.createMovableEntry(
        item.id,
        'furniture',
        spec.w,
        spec.h,
        item.startX,
        item.startY,
        rad,
        GROUPS_FURNITURE
      );
    }

    // Build rug strips
    for (const rug of level.rugs) {
      const rad = degToRad(rug.startAngleDeg);
      this.createMovableEntry(
        rug.id,
        'rug',
        rug.w,
        rug.h,
        rug.startX,
        rug.startY,
        rad,
        GROUPS_RUG
      );
    }
  }

  private createMovableEntry(
    id: string,
    kind: 'furniture' | 'rug',
    w: number,
    h: number,
    x: number,
    y: number,
    angleRad: number,
    groups: number
  ): void {
    if (!this.world) return;
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(x, y)
        .setRotation(angleRad)
        .setLinearDamping(8.0)
        .setAngularDamping(10.0)
        .setCcdEnabled(true)
        .setCanSleep(false)
    );

    const borderRadius = 0.06;
    const inset = borderRadius + 0.015;
    const hx = Math.max(0.08, w * 0.5 - inset);
    const hy = Math.max(0.08, h * 0.5 - inset);

    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.roundCuboid(hx, hy, borderRadius)
        .setCollisionGroups(groups)
        .setDensity(kind === 'furniture' ? 2.5 : 1.0)
        .setFriction(0.02)
        .setRestitution(0.0),
      body
    );

    this.entries.set(id, {
      id,
      kind,
      w,
      h,
      body,
      collider,
      targetAngle: angleRad,
      lastSafeAngle: angleRad,
      rotateTimer: 0,
      rotating: false,
      phantomLift: false,
      quickRotating: false,
      savedPos: { x, y },
      rotateStartPos: { x, y },
      rotateNudgeTarget: null,
    });
  }

  setItemTransform(id: string, x: number, y: number, angleRad: number): void {
    const entry = this.entries.get(id);
    if (!entry) return;
    const norm = normalizeAngle(angleRad);
    entry.body.setLinvel({ x: 0, y: 0 }, false);
    entry.body.setAngvel(0, false);
    entry.body.setTranslation({ x, y }, true);
    entry.body.setRotation(norm, true);
    entry.targetAngle = norm;
    entry.lastSafeAngle = norm;
    entry.rotating = false;
    entry.quickRotating = false;
    entry.rotateNudgeTarget = null;
    this.world?.propagateModifiedBodyPositionsToColliders();
  }

  beginDrag(id: string, phantomLift: boolean): boolean {
    const entry = this.entries.get(id);
    if (!entry || !this.world) return false;

    if (this.activeId && this.activeId !== id) {
      this.endDrag();
    }

    this.activeId = id;
    const pos = entry.body.translation();
    const rot = normalizeAngle(entry.body.rotation());
    entry.savedPos = { x: pos.x, y: pos.y };
    entry.targetAngle = snapAngleTo90(rot);
    entry.lastSafeAngle = entry.targetAngle;
    entry.rotating = false;
    entry.quickRotating = false;
    entry.rotateNudgeTarget = null;
    entry.phantomLift = phantomLift && entry.kind === 'furniture';

    entry.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    entry.body.enableCcd(true);
    entry.body.setLinvel({ x: 0, y: 0 }, true);
    entry.body.setAngvel(0, true);

    if (entry.phantomLift) {
      entry.collider.setCollisionGroups(GROUPS_PHANTOM);
    } else {
      entry.collider.setCollisionGroups(
        entry.kind === 'furniture' ? GROUPS_FURNITURE : GROUPS_RUG
      );
    }

    this.dragTarget = { x: pos.x, y: pos.y };
    return true;
  }

  private clampRugCenterToBounds(
    entry: PhysicsBodyEntry,
    x: number,
    y: number,
    angleRad: number
  ): { x: number; y: number } {
    if (!this.level) return { x, y };
    const snapped = snapAngleTo90(angleRad);
    const isSwapped = Math.abs(Math.abs(snapped) - Math.PI * 0.5) < 0.2;
    const halfW = (isSwapped ? entry.h : entry.w) * 0.5;
    const halfH = (isSwapped ? entry.w : entry.h) * 0.5;
    const b = this.level.bounds;
    const minX = b.minX + halfW;
    const maxX = b.maxX - halfW;
    const minY = b.minY + halfH;
    const maxY = b.maxY - halfH;
    return {
      x: minX <= maxX ? clamp(x, minX, maxX) : (b.minX + b.maxX) * 0.5,
      y: minY <= maxY ? clamp(y, minY, maxY) : (b.minY + b.maxY) * 0.5,
    };
  }

  updateDragTarget(x: number, y: number): void {
    if (!this.level) {
      this.dragTarget = { x, y };
      return;
    }
    const active = this.activeId ? this.entries.get(this.activeId) : undefined;
    if (active?.kind === 'rug') {
      this.dragTarget = this.clampRugCenterToBounds(active, x, y, active.targetAngle);
      return;
    }
    const pad = 0.4;
    this.dragTarget = {
      x: clamp(x, this.level.bounds.minX + pad, this.level.bounds.maxX - pad),
      y: clamp(y, this.level.bounds.minY + pad, this.level.bounds.maxY - pad),
    };
  }

  private findRotationNudgeTarget(
    entry: PhysicsBodyEntry,
    targetAngle: number
  ): { x: number; y: number } | null {
    if (!this.world || !this.level) return null;

    const pos = entry.body.translation();
    if (entry.kind === 'rug') {
      return this.clampRugCenterToBounds(entry, pos.x, pos.y, targetAngle);
    }

    const snapped = snapAngleTo90(targetAngle);
    const isSwapped = Math.abs(Math.abs(snapped) - Math.PI * 0.5) < 0.2;
    const halfW = (isSwapped ? entry.h : entry.w) * 0.5;
    const halfH = (isSwapped ? entry.w : entry.h) * 0.5;
    const b = this.level.bounds;
    const filterGroups = makeInteractionGroups(GROUP_FURNITURE, GROUP_WALL | GROUP_FURNITURE);

    const checkClear = (cx: number, cy: number): boolean => {
      if (
        cx - halfW < b.minX - 0.02 ||
        cx + halfW > b.maxX + 0.02 ||
        cy - halfH < b.minY - 0.02 ||
        cy + halfH > b.maxY + 0.02
      ) {
        return false;
      }
      const hit = this.world!.intersectionWithShape(
        { x: cx, y: cy },
        snapped,
        entry.collider.shape,
        undefined,
        filterGroups,
        entry.collider,
        entry.body
      );
      return hit === null;
    };

    if (checkClear(pos.x, pos.y)) {
      return { x: pos.x, y: pos.y };
    }

    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [Math.SQRT1_2, Math.SQRT1_2],
      [-Math.SQRT1_2, Math.SQRT1_2],
      [Math.SQRT1_2, -Math.SQRT1_2],
      [-Math.SQRT1_2, -Math.SQRT1_2],
    ];
    for (const r of [0.22, 0.44, 0.68]) {
      for (const [dx, dy] of dirs) {
        const cx = pos.x + dx * r;
        const cy = pos.y + dy * r;
        if (checkClear(cx, cy)) {
          return { x: cx, y: cy };
        }
      }
    }
    return null;
  }

  rotateItemBy90(id: string, quickTap = false): boolean {
    const entry = this.entries.get(id);
    if (!entry) return false;

    const pos = entry.body.translation();
    if (!entry.rotating) {
      entry.rotateStartPos = { x: pos.x, y: pos.y };
    }

    const base = entry.rotating ? entry.targetAngle : snapAngleTo90(entry.body.rotation());
    if (!entry.rotating) {
      entry.lastSafeAngle = base;
    }
    const newTarget = normalizeAngle(base + Math.PI * 0.5);
    entry.targetAngle = newTarget;
    entry.rotateTimer = 0;
    entry.rotating = true;

    if (entry.kind === 'rug' && this.activeId === id && this.dragTarget) {
      this.dragTarget = this.clampRugCenterToBounds(
        entry,
        this.dragTarget.x,
        this.dragTarget.y,
        newTarget
      );
    }

    if (quickTap && this.activeId !== id) {
      entry.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      entry.body.setLinvel({ x: 0, y: 0 }, true);
      entry.quickRotating = true;
      entry.rotateNudgeTarget = this.findRotationNudgeTarget(entry, newTarget);
    } else {
      entry.rotateNudgeTarget = null;
    }

    return true;
  }

  canDropPhantomAt(id: string): boolean {
    const entry = this.entries.get(id);
    if (!entry || !this.world || !this.level) return false;
    const pos = entry.body.translation();
    const rot = entry.body.rotation();

    // Must stay inside level bounds with its rotated extents
    const snapped = snapAngleTo90(rot);
    const isSwapped = Math.abs(Math.abs(snapped) - Math.PI * 0.5) < 0.2;
    const halfW = (isSwapped ? entry.h : entry.w) * 0.5;
    const halfH = (isSwapped ? entry.w : entry.h) * 0.5;
    const b = this.level.bounds;
    if (
      pos.x - halfW < b.minX - 0.03 ||
      pos.x + halfW > b.maxX + 0.03 ||
      pos.y - halfH < b.minY - 0.03 ||
      pos.y + halfH > b.maxY + 0.03
    ) {
      return false;
    }

    const filterGroups = makeInteractionGroups(GROUP_FURNITURE, GROUP_WALL | GROUP_FURNITURE);
    const hit = this.world.intersectionWithShape(
      pos,
      snapped,
      entry.collider.shape,
      undefined,
      filterGroups,
      entry.collider,
      entry.body
    );
    return hit === null;
  }

  endDrag(): { id: string; phantomUsed: boolean; phantomBlocked: boolean } | null {
    if (!this.activeId) return null;
    const id = this.activeId;
    const entry = this.entries.get(id);
    this.activeId = null;
    this.dragTarget = null;
    if (!entry) return null;

    let phantomUsed = false;
    let phantomBlocked = false;

    if (entry.phantomLift) {
      if (this.canDropPhantomAt(id)) {
        const cur = entry.body.translation();
        phantomUsed =
          Math.hypot(cur.x - entry.savedPos.x, cur.y - entry.savedPos.y) > 0.25 ||
          Math.abs(shortestAngleDiff(entry.targetAngle, entry.lastSafeAngle)) > 0.1;
      } else {
        entry.body.setTranslation(entry.savedPos, true);
        entry.body.setRotation(entry.lastSafeAngle, true);
        entry.targetAngle = entry.lastSafeAngle;
        phantomBlocked = true;
      }
      entry.phantomLift = false;
      entry.collider.setCollisionGroups(GROUPS_FURNITURE);
    }

    entry.body.setLinvel({ x: 0, y: 0 }, false);
    entry.body.setAngvel(0, false);

    const angleDiff = Math.abs(shortestAngleDiff(entry.targetAngle, entry.body.rotation()));
    if (angleDiff < 0.22) {
      entry.body.setRotation(entry.targetAngle, true);
      entry.lastSafeAngle = entry.targetAngle;
      entry.rotating = false;
    }

    if (!entry.rotating) {
      entry.body.setBodyType(RAPIER.RigidBodyType.Fixed, false);
    } else {
      entry.quickRotating = true;
    }

    this.world?.propagateModifiedBodyPositionsToColliders();
    return { id, phantomUsed, phantomBlocked };
  }

  step(dt: number): void {
    if (!this.world) return;
    const clampedDt = Math.min(0.033, Math.max(0.004, dt));
    this.world.timestep = clampedDt;

    if (this.bumpCooldown > 0) this.bumpCooldown -= clampedDt;
    if (this.doorCreakCooldown > 0) this.doorCreakCooldown -= clampedDt;

    // Drive active dragged body (stabilizing rotation toward targetAngle when not actively rotating)
    if (this.activeId && this.dragTarget) {
      const active = this.entries.get(this.activeId);
      if (active) {
        if (active.kind === 'rug') {
          this.dragTarget = this.clampRugCenterToBounds(
            active,
            this.dragTarget.x,
            this.dragTarget.y,
            active.targetAngle
          );
        }
        const pos = active.body.translation();
        const maxSpd = active.kind === 'rug' ? 16 : 13;
        const gain = active.kind === 'rug' ? 18 : 16;
        const vx = clamp((this.dragTarget.x - pos.x) * gain, -maxSpd, maxSpd);
        const vy = clamp((this.dragTarget.y - pos.y) * gain, -maxSpd, maxSpd);
        active.body.setLinvel({ x: vx, y: vy }, true);

        if (!active.rotating) {
          const angErr = shortestAngleDiff(active.targetAngle, active.body.rotation());
          active.body.setAngvel(clamp(angErr * 16, -8, 8), true);
        }
      }
    }

    // Drive rotating items (active or quick-tap settling with clearance nudge)
    for (const entry of this.entries.values()) {
      if (!entry.rotating && !entry.quickRotating) continue;

      if (entry.quickRotating && this.activeId !== entry.id) {
        if (entry.rotateNudgeTarget) {
          const pos = entry.body.translation();
          const maxNudgeSpd = entry.kind === 'rug' ? 8 : 4.5;
          const nudgeGain = entry.kind === 'rug' ? 14 : 10;
          const vx = clamp((entry.rotateNudgeTarget.x - pos.x) * nudgeGain, -maxNudgeSpd, maxNudgeSpd);
          const vy = clamp((entry.rotateNudgeTarget.y - pos.y) * nudgeGain, -maxNudgeSpd, maxNudgeSpd);
          entry.body.setLinvel({ x: vx, y: vy }, true);
        } else {
          const curV = entry.body.linvel();
          entry.body.setLinvel(
            {
              x: clamp(curV.x * 0.85, -3.5, 3.5),
              y: clamp(curV.y * 0.85, -3.5, 3.5),
            },
            true
          );
        }
      }

      const curAngle = entry.body.rotation();
      const diff = shortestAngleDiff(entry.targetAngle, curAngle);
      entry.rotateTimer += clampedDt;

      if (Math.abs(diff) < 0.045) {
        if (entry.kind === 'rug' && this.activeId !== entry.id) {
          const curP = entry.body.translation();
          entry.body.setTranslation(
            this.clampRugCenterToBounds(entry, curP.x, curP.y, entry.targetAngle),
            true
          );
        }
        entry.body.setLinvel({ x: 0, y: 0 }, false);
        entry.body.setAngvel(0, false);
        entry.body.setRotation(entry.targetAngle, true);
        entry.lastSafeAngle = entry.targetAngle;
        entry.rotating = false;
        entry.rotateNudgeTarget = null;
        if (entry.quickRotating && this.activeId !== entry.id) {
          entry.quickRotating = false;
          entry.body.setBodyType(RAPIER.RigidBodyType.Fixed, false);
        }
        this.callbacks.onRotateComplete?.(entry.id, entry.targetAngle);
      } else if (entry.rotateTimer > 0.48) {
        // Blocked rotation: revert to last safe 90 deg angle & pre-rotation position
        entry.targetAngle = entry.lastSafeAngle;
        entry.body.setLinvel({ x: 0, y: 0 }, false);
        entry.body.setAngvel(0, false);
        entry.body.setRotation(entry.lastSafeAngle, true);
        entry.rotating = false;
        entry.rotateNudgeTarget = null;
        if (entry.quickRotating && this.activeId !== entry.id) {
          entry.body.setTranslation(entry.rotateStartPos, true);
          entry.quickRotating = false;
          entry.body.setBodyType(RAPIER.RigidBodyType.Fixed, false);
        }
        this.callbacks.onRotateBlocked?.(entry.id);
      } else {
        entry.body.setAngvel(clamp(diff * 20, -13, 13), true);
      }
    }

    const prevSpeed =
      this.activeId && this.entries.get(this.activeId)
        ? Math.hypot(
            this.entries.get(this.activeId)!.body.linvel().x,
            this.entries.get(this.activeId)!.body.linvel().y
          )
        : 0;

    this.world.step();

    // Detect bumps during drag
    if (this.activeId) {
      const active = this.entries.get(this.activeId);
      if (active && !active.phantomLift) {
        const postVel = active.body.linvel();
        const postSpeed = Math.hypot(postVel.x, postVel.y);
        if (prevSpeed > 3.2 && postSpeed < prevSpeed * 0.5 && this.bumpCooldown <= 0) {
          let touching = false;
          this.world.contactPairsWith(active.collider, () => {
            touching = true;
          });
          if (touching) {
            this.bumpCooldown = 0.14;
            this.callbacks.onBump?.(active.id, clamp(prevSpeed / 10, 0.2, 1));
          }
        }
      }
    }

    // Detect door swings for creak audio
    for (const door of this.doorEntries.values()) {
      const ang = door.leaf.rotation();
      const delta = Math.abs(shortestAngleDiff(ang, door.lastAngle));
      door.lastAngle = ang;
      if (delta > 0.045 && this.doorCreakCooldown <= 0) {
        this.doorCreakCooldown = 0.25;
        this.callbacks.onDoorCreak?.(door.id, delta / clampedDt);
      }
    }
  }

  getItemPose(id: string): { x: number; y: number; angle: number } | null {
    const entry = this.entries.get(id);
    if (!entry) return null;
    const t = entry.body.translation();
    return { x: t.x, y: t.y, angle: normalizeAngle(entry.body.rotation()) };
  }

  getItemDims(id: string): { w: number; h: number } | null {
    const entry = this.entries.get(id);
    if (!entry) return null;
    return { w: entry.w, h: entry.h };
  }

  getDoorPose(id: string): { x: number; y: number; angle: number } | null {
    const door = this.doorEntries.get(id);
    if (!door) return null;
    const t = door.leaf.translation();
    return { x: t.x, y: t.y, angle: normalizeAngle(door.leaf.rotation()) };
  }

  dispose(): void {
    this.activeId = null;
    this.dragTarget = null;
    this.entries.clear();
    this.doorEntries.clear();
    if (this.world) {
      this.world.free();
      this.world = null;
    }
  }
}
