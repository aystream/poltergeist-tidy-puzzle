import * as THREE from 'three';
import { FURNITURE_SPECS } from '../levels/levelData';
import { boxesOverlap, getOrientedDims } from '../levels/levelValidator';
import { degToRad } from '../physics/PhysicsWorld';
import {
  ApartmentThemeConfig,
  FloorStyle,
  FurnitureType,
  LevelDef,
} from '../types';

export interface SilhouetteEntry {
  id: string;
  kind: 'furniture' | 'rug';
  typeKey: string;
  overlapsRug: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  borderMat?: THREE.MeshBasicMaterial;
  matched: boolean;
  highlighted: boolean;
}

export interface RoomVisualBundle {
  group: THREE.Group;
  doorMeshes: Map<string, THREE.Group>;
  silhouettes: Map<string, SilhouetteEntry>;
  applyTheme: (theme: ApartmentThemeConfig) => void;
  setSilhouetteState: (id: string, opts: { highlighted?: boolean; matched?: boolean }) => void;
  dispose: () => void;
}

const WALL_HEIGHT = 1.18;

function paintFloorTexture(
  canvas: HTMLCanvasElement,
  style: FloorStyle,
  colors: [string, string]
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const s = canvas.width;
  ctx.fillStyle = colors[0];
  ctx.fillRect(0, 0, s, s);

  if (style === 'wood') {
    const planks = 4;
    const pw = s / planks;
    for (let i = 0; i < planks; i++) {
      ctx.fillStyle = i % 2 === 0 ? colors[0] : colors[1];
      ctx.fillRect(i * pw, 0, pw, s);
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      ctx.fillRect(i * pw, 0, 2, s);
    }
  } else {
    const half = s * 0.5;
    ctx.fillStyle = colors[1];
    ctx.fillRect(0, 0, half, half);
    ctx.fillRect(half, half, half, half);
  }
}

function createSilhouetteTexture(kind: 'furniture' | 'rug', type?: FurnitureType): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.roundRect(6, 6, 116, 116, 16);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 6;
    if (kind === 'rug') {
      ctx.setLineDash([12, 8]);
    }
    ctx.strokeRect(10, 10, 108, 108);
    ctx.setLineDash([]);

    // Orientation cue so players immediately see which direction a piece faces
    if (kind === 'furniture' && type) {
      ctx.fillStyle = 'rgba(15, 24, 44, 0.44)';
      if (type === 'bed') {
        ctx.fillRect(28, 18, 72, 22);
      } else if (type === 'chair' || type === 'sofa') {
        ctx.fillRect(20, 14, 88, 18);
      } else if (type === 'toilet') {
        ctx.fillRect(28, 14, 72, 24);
        ctx.beginPath();
        ctx.arc(64, 78, 22, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'bathtub') {
        ctx.beginPath();
        ctx.arc(28, 64, 10, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'kitchen_sink' || type === 'bath_sink') {
        ctx.beginPath();
        ctx.arc(64, 24, 9, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'wardrobe' || type === 'tv_stand' || type === 'bookshelf' || type === 'fridge' || type === 'desk') {
        ctx.fillRect(24, 102, 80, 10);
      } else if (type === 'stove') {
        ctx.fillRect(104, 24, 8, 80);
        for (const [bx, bz] of [
          [42, 34],
          [86, 34],
          [42, 68],
          [86, 68],
        ]) {
          ctx.beginPath();
          ctx.arc(bx, bz, 11, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSilhouetteBorderTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(12, 18, 34, 0.65)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(7, 7, 114, 114, 16);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.98)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(7, 7, 114, 114, 16);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildRoomVisuals(
  level: LevelDef,
  initialTheme: ApartmentThemeConfig
): RoomVisualBundle {
  const group = new THREE.Group();
  const doorMeshes = new Map<string, THREE.Group>();
  const silhouettes = new Map<string, SilhouetteEntry>();
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTex: THREE.Texture[] = [];

  // Shared two-tone wall materials
  const wallTopMat = new THREE.MeshStandardMaterial({
    color: initialTheme.wallTopColor,
    roughness: 0.55,
    metalness: 0.04,
  });
  const wallSideMat = new THREE.MeshStandardMaterial({
    color: initialTheme.wallSideColor,
    roughness: 0.65,
    metalness: 0.04,
  });
  const wallMats = [wallSideMat, wallSideMat, wallTopMat, wallSideMat, wallSideMat, wallSideMat];
  disposableMats.push(wallTopMat, wallSideMat);

  // Room floors
  const floorRecords: Array<{
    style: FloorStyle;
    canvas: HTMLCanvasElement;
    tex: THREE.CanvasTexture;
    mat: THREE.MeshStandardMaterial;
  }> = [];

  for (const room of level.rooms) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    paintFloorTexture(canvas, room.floorStyle, initialTheme.floors[room.floorStyle]);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(1, room.w * 0.5), Math.max(1, room.h * 0.5));

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.85,
      metalness: 0.0,
    });
    const geo = new THREE.PlaneGeometry(room.w, room.h);
    geo.rotateX(-Math.PI * 0.5);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(room.x, 0, room.y);
    mesh.receiveShadow = true;
    group.add(mesh);

    disposableGeos.push(geo);
    disposableMats.push(mat);
    disposableTex.push(tex);
    floorRecords.push({ style: room.floorStyle, canvas, tex, mat });
  }

  // Subtle dark outer apartment plinth underneath
  const bw = level.bounds.maxX - level.bounds.minX + 1.2;
  const bh = level.bounds.maxY - level.bounds.minY + 1.2;
  const bcx = (level.bounds.minX + level.bounds.maxX) * 0.5;
  const bcy = (level.bounds.minY + level.bounds.maxY) * 0.5;
  const baseGeo = new THREE.BoxGeometry(bw, 0.35, bh);
  const baseMat = new THREE.MeshStandardMaterial({ color: '#1a202c', roughness: 0.9 });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.set(bcx, -0.18, bcy);
  baseMesh.receiveShadow = true;
  group.add(baseMesh);
  disposableGeos.push(baseGeo);
  disposableMats.push(baseMat);

  // Walls
  for (const wall of level.walls) {
    const geo = new THREE.BoxGeometry(wall.w, WALL_HEIGHT, wall.h);
    const mesh = new THREE.Mesh(geo, wallMats);
    mesh.position.set(wall.x, WALL_HEIGHT * 0.5, wall.y);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposableGeos.push(geo);
  }

  // Hinged Doors
  const doorWoodMat = new THREE.MeshStandardMaterial({ color: '#d7a169', roughness: 0.5 });
  const doorBalconyMat = new THREE.MeshStandardMaterial({ color: '#b76c3a', roughness: 0.45 });
  const doorGlassMat = new THREE.MeshStandardMaterial({
    color: '#88c5d9',
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.65,
  });
  const knobMat = new THREE.MeshStandardMaterial({ color: '#f3cf7a', roughness: 0.25, metalness: 0.6 });
  disposableMats.push(doorWoodMat, doorBalconyMat, doorGlassMat, knobMat);

  for (const door of level.doors) {
    const doorGroup = new THREE.Group();
    const leafGeo = new THREE.BoxGeometry(door.length, WALL_HEIGHT * 0.92, door.thickness);
    const leafMesh = new THREE.Mesh(
      leafGeo,
      door.style === 'balcony' ? doorBalconyMat : doorWoodMat
    );
    leafMesh.position.y = WALL_HEIGHT * 0.46;
    leafMesh.castShadow = true;
    leafMesh.receiveShadow = true;
    doorGroup.add(leafMesh);
    disposableGeos.push(leafGeo);

    if (door.style === 'balcony') {
      const glassGeo = new THREE.BoxGeometry(door.length * 0.72, WALL_HEIGHT * 0.55, door.thickness + 0.02);
      const glass = new THREE.Mesh(glassGeo, doorGlassMat);
      glass.position.y = WALL_HEIGHT * 0.5;
      doorGroup.add(glass);
      disposableGeos.push(glassGeo);
    }

    const knobGeo = new THREE.SphereGeometry(0.06, 10, 8);
    const knob1 = new THREE.Mesh(knobGeo, knobMat);
    knob1.position.set(door.length * 0.36, WALL_HEIGHT * 0.46, door.thickness * 0.75);
    const knob2 = new THREE.Mesh(knobGeo, knobMat);
    knob2.position.set(door.length * 0.36, WALL_HEIGHT * 0.46, -door.thickness * 0.75);
    doorGroup.add(knob1, knob2);
    disposableGeos.push(knobGeo);

    // Initial position
    const cx = door.hingeX + Math.cos(door.restAngle) * door.length * 0.5;
    const cy = door.hingeY + Math.sin(door.restAngle) * door.length * 0.5;
    doorGroup.position.set(cx, 0, cy);
    doorGroup.rotation.y = -door.restAngle;

    group.add(doorGroup);
    doorMeshes.set(door.id, doorGroup);
  }

  // Rug target silhouettes
  const rugSilTex = createSilhouetteTexture('rug');
  disposableTex.push(rugSilTex);
  for (const rug of level.rugs) {
    const geo = new THREE.PlaneGeometry(rug.w - 0.04, rug.h - 0.04);
    geo.rotateX(-Math.PI * 0.5);
    const mat = new THREE.MeshBasicMaterial({
      map: rugSilTex,
      color: initialTheme.silhouetteTint,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(rug.targetX, 0.006, rug.targetY);
    mesh.rotation.y = -degToRad(rug.targetAngleDeg);
    group.add(mesh);

    disposableGeos.push(geo);
    disposableMats.push(mat);
    silhouettes.set(rug.id, {
      id: rug.id,
      kind: 'rug',
      typeKey: 'rug',
      overlapsRug: false,
      mesh,
      mat,
      matched: false,
      highlighted: false,
    });
  }

  // Precompute rug target footprint boxes to boost contrast of silhouettes over rugs
  const rugTargetBoxes = level.rugs.map((rug) => {
    const d = getOrientedDims(rug.w, rug.h, rug.targetAngleDeg);
    return { x: rug.targetX, y: rug.targetY, w: d.w, h: d.h };
  });

  // Furniture target silhouettes (drawn above both resting & dragged rugs with high-contrast frame)
  const borderTex = createSilhouetteBorderTexture();
  disposableTex.push(borderTex);
  const typeTexCache = new Map<FurnitureType, THREE.CanvasTexture>();
  for (const item of level.furniture) {
    const spec = FURNITURE_SPECS[item.type];
    let tex = typeTexCache.get(item.type);
    if (!tex) {
      tex = createSilhouetteTexture('furniture', item.type);
      typeTexCache.set(item.type, tex);
      disposableTex.push(tex);
    }

    const dims = getOrientedDims(spec.w, spec.h, item.targetAngleDeg);
    const itemBox = { x: item.targetX, y: item.targetY, w: dims.w, h: dims.h };
    const overlapsRug = rugTargetBoxes.some((rb) => boxesOverlap(itemBox, rb, -0.02));

    const geo = new THREE.PlaneGeometry(spec.w - 0.02, spec.h - 0.02);
    geo.rotateX(-Math.PI * 0.5);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: initialTheme.silhouetteTint,
      transparent: true,
      opacity: overlapsRug ? 0.58 : 0.4,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(item.targetX, 0.052, item.targetY);
    mesh.rotation.y = -degToRad(item.targetAngleDeg);

    const borderGeo = new THREE.PlaneGeometry(spec.w, spec.h);
    borderGeo.rotateX(-Math.PI * 0.5);
    const borderMat = new THREE.MeshBasicMaterial({
      map: borderTex,
      color: '#ffffff',
      transparent: true,
      opacity: overlapsRug ? 0.92 : 0.52,
      depthWrite: false,
    });
    const borderMesh = new THREE.Mesh(borderGeo, borderMat);
    borderMesh.position.y = 0.002;
    mesh.add(borderMesh);

    group.add(mesh);

    disposableGeos.push(geo, borderGeo);
    disposableMats.push(mat, borderMat);
    silhouettes.set(item.id, {
      id: item.id,
      kind: 'furniture',
      typeKey: item.type,
      overlapsRug,
      mesh,
      mat,
      borderMat,
      matched: false,
      highlighted: false,
    });
  }

  let currentTheme = initialTheme;

  const refreshSilhouetteColor = (entry: SilhouetteEntry) => {
    if (entry.matched) {
      entry.mesh.visible = false;
    } else if (entry.highlighted) {
      entry.mesh.visible = true;
      entry.mat.color.set(currentTheme.silhouetteActiveTint);
      entry.mat.opacity = 0.84;
      if (entry.borderMat) entry.borderMat.opacity = 1.0;
    } else {
      entry.mesh.visible = true;
      entry.mat.color.set(currentTheme.silhouetteTint);
      entry.mat.opacity =
        entry.kind === 'rug' ? 0.34 : entry.overlapsRug ? 0.58 : 0.4;
      if (entry.borderMat) {
        entry.borderMat.opacity = entry.overlapsRug ? 0.92 : 0.52;
      }
    }
  };

  return {
    group,
    doorMeshes,
    silhouettes,
    applyTheme(theme: ApartmentThemeConfig) {
      currentTheme = theme;
      wallTopMat.color.set(theme.wallTopColor);
      wallSideMat.color.set(theme.wallSideColor);
      for (const rec of floorRecords) {
        paintFloorTexture(rec.canvas, rec.style, theme.floors[rec.style]);
        rec.tex.needsUpdate = true;
      }
      for (const sil of silhouettes.values()) {
        refreshSilhouetteColor(sil);
      }
    },
    setSilhouetteState(id: string, opts: { highlighted?: boolean; matched?: boolean }) {
      const entry = silhouettes.get(id);
      if (!entry) return;
      if (opts.highlighted !== undefined) entry.highlighted = opts.highlighted;
      if (opts.matched !== undefined) entry.matched = opts.matched;
      refreshSilhouetteColor(entry);
    },
    dispose() {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTex.forEach((t) => t.dispose());
    },
  };
}
