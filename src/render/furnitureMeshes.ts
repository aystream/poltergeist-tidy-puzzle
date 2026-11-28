import * as THREE from 'three';
import { FURNITURE_SPECS } from '../levels/levelData';
import { ApartmentThemeConfig, FurnitureStyleConfig, FurnitureType, RugStripDef } from '../types';

export interface FurnitureMaterialSet {
  woodPrimary: THREE.MeshStandardMaterial;
  woodAccent: THREE.MeshStandardMaterial;
  appliance: THREE.MeshStandardMaterial;
  ceramic: THREE.MeshStandardMaterial;
  ceramicInner: THREE.MeshStandardMaterial;
  fabric: THREE.MeshStandardMaterial;
  pillow: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  pot: THREE.MeshStandardMaterial;
  leaf: THREE.MeshStandardMaterial;
  bookColors: THREE.MeshStandardMaterial[];
}

function computeCeramicInnerColor(style: FurnitureStyleConfig): THREE.Color {
  return new THREE.Color(style.bathCeramic).lerp(new THREE.Color('#f4f9ff'), 0.76);
}

export function createFurnitureMaterials(style: FurnitureStyleConfig): FurnitureMaterialSet {
  return {
    woodPrimary: new THREE.MeshStandardMaterial({ color: style.woodPrimary, roughness: 0.62, metalness: 0.05 }),
    woodAccent: new THREE.MeshStandardMaterial({ color: style.woodAccent, roughness: 0.68, metalness: 0.06 }),
    appliance: new THREE.MeshStandardMaterial({ color: style.kitchenAppliance, roughness: 0.35, metalness: 0.12 }),
    ceramic: new THREE.MeshStandardMaterial({ color: style.bathCeramic, roughness: 0.25, metalness: 0.08 }),
    ceramicInner: new THREE.MeshStandardMaterial({
      color: computeCeramicInnerColor(style),
      roughness: 0.2,
      metalness: 0.05,
    }),
    fabric: new THREE.MeshStandardMaterial({ color: style.fabricPrimary, roughness: 0.85, metalness: 0.02 }),
    pillow: new THREE.MeshStandardMaterial({ color: style.pillowColor, roughness: 0.82, metalness: 0.0 }),
    metal: new THREE.MeshStandardMaterial({ color: style.metalAccent, roughness: 0.26, metalness: 0.58 }),
    dark: new THREE.MeshStandardMaterial({ color: '#2b3446', roughness: 0.4, metalness: 0.2 }),
    pot: new THREE.MeshStandardMaterial({ color: '#c87352', roughness: 0.72, metalness: 0.04 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#45b864', roughness: 0.55, metalness: 0.04 }),
    bookColors: [
      new THREE.MeshStandardMaterial({ color: '#ef6c6c', roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: '#56a8f5', roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: '#f3c14b', roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: '#58c98a', roughness: 0.7 }),
    ],
  };
}

export function applyFurnitureStyleToMaterials(
  mats: FurnitureMaterialSet,
  style: FurnitureStyleConfig
): void {
  mats.woodPrimary.color.set(style.woodPrimary);
  mats.woodAccent.color.set(style.woodAccent);
  mats.appliance.color.set(style.kitchenAppliance);
  mats.ceramic.color.set(style.bathCeramic);
  mats.ceramicInner.color.copy(computeCeramicInnerColor(style));
  mats.fabric.color.set(style.fabricPrimary);
  mats.pillow.color.set(style.pillowColor);
  mats.metal.color.set(style.metalAccent);
}

function addBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCyl(
  parent: THREE.Group,
  rt: number,
  rb: number,
  h: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  segs = 18
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function createFurnitureMesh(
  id: string,
  type: FurnitureType,
  mats: FurnitureMaterialSet
): THREE.Group {
  const root = new THREE.Group();
  root.userData.pickId = id;
  root.userData.pickKind = 'furniture';
  root.userData.furnitureType = type;

  const spec = FURNITURE_SPECS[type];

  switch (type) {
    case 'bed': {
      addBox(root, spec.w, 0.22, spec.h, 0, 0.14, 0, mats.woodAccent);
      addBox(root, spec.w - 0.04, 0.38, 0.13, 0, 0.34, -spec.h * 0.5 + 0.065, mats.woodPrimary);
      addBox(root, spec.w - 0.1, 0.16, spec.h - 0.18, 0, 0.31, 0.04, mats.pillow);
      addBox(root, spec.w - 0.08, 0.18, spec.h * 0.56, 0, 0.32, 0.34, mats.fabric);
      // Folded sheet band along top edge of blanket
      addBox(root, spec.w - 0.07, 0.19, 0.16, 0, 0.33, -0.15, mats.ceramicInner);
      // Soft rounded pillow
      addBox(root, spec.w * 0.56, 0.11, 0.3, 0, 0.43, -spec.h * 0.5 + 0.34, mats.pillow);
      addCyl(root, 0.14, 0.14, 0.11, -spec.w * 0.27, 0.43, -spec.h * 0.5 + 0.34, mats.pillow, 12);
      addCyl(root, 0.14, 0.14, 0.11, spec.w * 0.27, 0.43, -spec.h * 0.5 + 0.34, mats.pillow, 12);
      break;
    }

    case 'wardrobe': {
      addBox(root, spec.w, 1.14, spec.h, 0, 0.58, 0, mats.woodAccent);
      // Crisp top frame rim + recessed top shelf center
      addBox(root, spec.w - 0.04, 0.08, 0.1, 0, 1.16, -spec.h * 0.5 + 0.05, mats.woodPrimary);
      addBox(root, spec.w - 0.04, 0.08, 0.1, 0, 1.16, spec.h * 0.5 - 0.05, mats.woodPrimary);
      addBox(root, 0.1, 0.08, spec.h - 0.16, -spec.w * 0.5 + 0.05, 1.16, 0, mats.woodPrimary);
      addBox(root, 0.1, 0.08, spec.h - 0.16, spec.w * 0.5 - 0.05, 1.16, 0, mats.woodPrimary);
      addBox(root, spec.w - 0.24, 0.04, spec.h - 0.24, 0, 1.14, 0, mats.woodAccent);
      // Clear double-door front seam + brass handles on +Z front
      const doorW = (spec.w - 0.18) * 0.5;
      addBox(root, doorW, 1.04, 0.06, -doorW * 0.5 - 0.025, 0.58, spec.h * 0.5 - 0.02, mats.woodPrimary);
      addBox(root, doorW, 1.04, 0.06, doorW * 0.5 + 0.025, 0.58, spec.h * 0.5 - 0.02, mats.woodPrimary);
      addCyl(root, 0.042, 0.042, 0.09, -0.095, 0.62, spec.h * 0.5 + 0.03, mats.metal, 10).rotation.x = Math.PI * 0.5;
      addCyl(root, 0.042, 0.042, 0.09, 0.095, 0.62, spec.h * 0.5 + 0.03, mats.metal, 10).rotation.x = Math.PI * 0.5;
      break;
    }

    case 'table': {
      addBox(root, spec.w, 0.12, spec.h, 0, 0.66, 0, mats.woodPrimary);
      addBox(root, spec.w - 0.12, 0.03, spec.h - 0.12, 0, 0.72, 0, mats.woodPrimary);
      const lx = spec.w * 0.5 - 0.1;
      const lz = spec.h * 0.5 - 0.1;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBox(root, 0.1, 0.62, 0.1, sx * lx, 0.31, sz * lz, mats.woodAccent);
        }
      }
      break;
    }

    case 'chair': {
      // Rounded designer chair with corner posts & plump inset cushion
      addBox(root, 0.66, 0.14, 0.62, 0, 0.36, 0.05, mats.pillow);
      addBox(root, 0.78, 0.14, 0.72, 0, 0.25, 0.02, mats.woodPrimary);
      addBox(root, 0.68, 0.5, 0.13, 0, 0.48, -0.32, mats.woodPrimary);
      addBox(root, 0.13, 0.45, 0.58, -0.34, 0.45, -0.02, mats.woodPrimary);
      addBox(root, 0.13, 0.45, 0.58, 0.34, 0.45, -0.02, mats.woodPrimary);
      addCyl(root, 0.075, 0.075, 0.5, -0.33, 0.48, -0.3, mats.woodPrimary, 12);
      addCyl(root, 0.075, 0.075, 0.5, 0.33, 0.48, -0.3, mats.woodPrimary, 12);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBox(root, 0.095, 0.2, 0.095, sx * 0.32, 0.1, sz * 0.28, mats.woodAccent);
        }
      }
      break;
    }

    case 'kitchen_sink': {
      addBox(root, spec.w, 0.78, spec.h, 0, 0.39, 0, mats.appliance);
      // Sleek metallic basin rim + pale inner basin + angled spout + drain dot
      addBox(root, 0.68, 0.05, 0.58, 0, 0.795, 0.06, mats.metal);
      addBox(root, 0.56, 0.06, 0.46, 0, 0.805, 0.06, mats.ceramicInner);
      addCyl(root, 0.045, 0.045, 0.02, 0, 0.836, 0.06, mats.metal, 12);
      addCyl(root, 0.04, 0.05, 0.18, 0, 0.88, -0.32, mats.metal, 12);
      addBox(root, 0.06, 0.05, 0.2, 0, 0.94, -0.22, mats.metal);
      break;
    }

    case 'stove': {
      addBox(root, spec.w, 0.82, spec.h, 0, 0.41, 0, mats.appliance);
      addBox(root, spec.w - 0.1, 0.04, spec.h - 0.24, 0, 0.84, 0, mats.pillow);
      const burnerPositions: Array<[number, number, number]> = [
        [-0.17, -0.46, 0.145],
        [0.17, -0.46, 0.115],
        [-0.17, 0.14, 0.115],
        [0.17, 0.14, 0.145],
      ];
      for (const [bx, bz, br] of burnerPositions) {
        addCyl(root, br, br, 0.025, bx, 0.862, bz, mats.dark, 18);
        addCyl(root, br * 0.62, br * 0.62, 0.032, bx, 0.868, bz, mats.metal, 16);
      }
      // Prep counter half + metallic oven handle bar & dials along +X front edge
      addBox(root, spec.w - 0.08, 0.05, 0.65, 0, 0.85, 0.78, mats.appliance);
      addBox(root, 0.05, 0.05, 0.92, spec.w * 0.5 + 0.02, 0.68, -0.15, mats.metal);
      for (let k = 0; k < 4; k++) {
        addCyl(root, 0.035, 0.035, 0.04, spec.w * 0.5 + 0.015, 0.79, -0.5 + k * 0.22, mats.dark, 10).rotation.z =
          Math.PI * 0.5;
      }
      break;
    }

    case 'fridge': {
      addBox(root, spec.w, 1.38, spec.h, 0, 0.69, 0, mats.appliance);
      addBox(root, spec.w - 0.08, 0.04, spec.h - 0.08, 0, 1.39, 0, mats.ceramicInner);
      addBox(root, spec.w - 0.06, 0.04, 0.08, 0, 0.96, spec.h * 0.5, mats.metal);
      addBox(root, 0.06, 0.34, 0.06, -0.32, 1.15, spec.h * 0.5 + 0.03, mats.metal);
      addBox(root, 0.06, 0.48, 0.06, -0.32, 0.58, spec.h * 0.5 + 0.03, mats.metal);
      break;
    }

    case 'bathtub': {
      addBox(root, spec.w, 0.54, spec.h, 0, 0.27, 0, mats.ceramic);
      // Rounded capsule-like inner tub cavity
      const innerW = spec.w - 0.58;
      const innerR = (spec.h - 0.28) * 0.5;
      addBox(root, innerW, 0.14, innerR * 2, 0.03, 0.51, 0, mats.ceramicInner);
      addCyl(root, innerR, innerR, 0.14, 0.03 - innerW * 0.5, 0.51, 0, mats.ceramicInner, 20);
      addCyl(root, innerR, innerR, 0.14, 0.03 + innerW * 0.5, 0.51, 0, mats.ceramicInner, 20);
      addCyl(root, 0.055, 0.055, 0.03, -0.58, 0.585, 0, mats.metal, 14);
      addBox(root, 0.18, 0.08, 0.08, -spec.w * 0.5 + 0.12, 0.6, 0, mats.metal);
      break;
    }

    case 'bath_sink': {
      addBox(root, spec.w - 0.1, 0.72, spec.h - 0.1, 0, 0.36, -0.02, mats.ceramic);
      addCyl(root, 0.39, 0.33, 0.14, 0, 0.74, 0.04, mats.ceramic, 22);
      addCyl(root, 0.26, 0.2, 0.07, 0, 0.8, 0.05, mats.ceramicInner, 20);
      addCyl(root, 0.04, 0.04, 0.02, 0, 0.835, 0.05, mats.metal, 12);
      addCyl(root, 0.04, 0.05, 0.15, 0, 0.85, -0.26, mats.metal, 12);
      addBox(root, 0.06, 0.04, 0.18, 0, 0.91, -0.17, mats.metal);
      break;
    }

    case 'toilet': {
      // Cistern tank at -Z with beveled top cap + chrome flush button
      addBox(root, 0.74, 0.74, 0.36, 0, 0.37, -0.34, mats.ceramic);
      addBox(root, 0.78, 0.06, 0.4, 0, 0.75, -0.34, mats.ceramicInner);
      addCyl(root, 0.06, 0.06, 0.04, 0, 0.79, -0.34, mats.metal, 12);
      // Pedestal + pale porcelain cavity + sculpted torus seat at +Z
      addCyl(root, 0.35, 0.25, 0.44, 0, 0.22, 0.18, mats.ceramic, 22);
      addCyl(root, 0.24, 0.16, 0.08, 0, 0.45, 0.18, mats.ceramicInner, 20);
      const seat = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.08, 12, 24), mats.pillow);
      seat.rotation.x = Math.PI * 0.5;
      seat.position.set(0, 0.49, 0.18);
      seat.castShadow = true;
      seat.receiveShadow = true;
      root.add(seat);
      break;
    }

    case 'sofa': {
      addBox(root, spec.w, 0.34, spec.h, 0, 0.2, 0.04, mats.fabric);
      addBox(root, spec.w, 0.78, 0.24, 0, 0.42, -spec.h * 0.5 + 0.14, mats.woodAccent);
      addBox(root, 0.22, 0.58, spec.h - 0.06, -spec.w * 0.5 + 0.12, 0.32, 0, mats.woodAccent);
      addBox(root, 0.22, 0.58, spec.h - 0.06, spec.w * 0.5 - 0.12, 0.32, 0, mats.woodAccent);
      const cushW = (spec.w - 0.52) / 3;
      for (let i = -1; i <= 1; i++) {
        addBox(root, cushW - 0.03, 0.14, spec.h - 0.34, i * cushW, 0.41, 0.1, mats.pillow);
      }
      break;
    }

    case 'tv_stand': {
      addBox(root, spec.w, 0.44, spec.h, 0, 0.22, 0, mats.woodPrimary);
      addBox(root, spec.w - 0.16, 0.06, spec.h - 0.12, 0, 0.45, 0, mats.woodAccent);
      addBox(root, spec.w - 0.2, 0.08, 0.16, 0, 0.49, -0.05, mats.dark);
      addBox(root, spec.w - 0.3, 0.54, 0.07, 0, 0.78, -0.05, mats.dark);
      // Glossy screen face + pale sheen bar toward +Z
      addBox(root, spec.w - 0.4, 0.44, 0.025, 0, 0.78, -0.005, mats.metal);
      const sheen = addBox(root, 0.45, 0.08, 0.03, -0.25, 0.85, 0.002, mats.ceramicInner);
      sheen.rotation.z = -0.35;
      break;
    }

    case 'bookshelf': {
      addBox(root, spec.w, 1.28, spec.h, 0, 0.64, 0, mats.woodAccent);
      for (let shelf = 0; shelf < 3; shelf++) {
        const sy = 0.25 + shelf * 0.38;
        addBox(root, spec.w - 0.14, 0.06, spec.h - 0.08, 0, sy, 0.04, mats.woodPrimary);
        for (let b = 0; b < 5; b++) {
          const bx = -spec.w * 0.35 + b * 0.28;
          const mat = mats.bookColors[(shelf + b) % mats.bookColors.length];
          addBox(root, 0.16, 0.25, 0.45, bx, sy + 0.15, 0.06, mat);
        }
      }
      break;
    }

    case 'desk': {
      addBox(root, spec.w, 0.1, spec.h, 0, 0.68, 0, mats.woodPrimary);
      addBox(root, 0.45, 0.64, spec.h - 0.1, -spec.w * 0.5 + 0.24, 0.32, 0, mats.woodAccent);
      addBox(root, 0.12, 0.64, spec.h - 0.1, spec.w * 0.5 - 0.1, 0.32, 0, mats.woodAccent);
      // Laptop on desk
      addBox(root, 0.46, 0.03, 0.32, 0.05, 0.75, 0.08, mats.metal);
      const screen = addBox(root, 0.46, 0.3, 0.03, 0.05, 0.89, -0.07, mats.dark);
      screen.rotation.x = -0.22;
      break;
    }

    case 'plant': {
      addCyl(root, 0.28, 0.2, 0.42, 0, 0.21, 0, mats.pot, 16);
      addCyl(root, 0.24, 0.24, 0.05, 0, 0.42, 0, mats.dark, 14);
      addCyl(root, 0.04, 0.05, 0.36, 0, 0.58, 0, mats.woodAccent, 8);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const leaf = addBox(root, 0.32, 0.06, 0.18, Math.cos(ang) * 0.18, 0.78 + (i % 2) * 0.12, Math.sin(ang) * 0.18, mats.leaf);
        leaf.rotation.y = -ang;
        leaf.rotation.z = 0.35;
      }
      addCyl(root, 0.14, 0.08, 0.24, 0, 0.94, 0, mats.leaf, 10);
      break;
    }
  }

  return root;
}

export function paintRugCanvas(
  canvas: HTMLCanvasElement,
  strip: RugStripDef,
  theme: ApartmentThemeConfig
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = theme.rugPrimaryColor;
  ctx.fillRect(0, 0, w, h);

  // Geometric triangle / chevron blocks inspired by colorful puzzle rugs
  ctx.fillStyle = theme.rugAccentColor;
  const cols = Math.max(2, Math.round(strip.w * 1.5));
  const rows = Math.max(1, Math.round(strip.h * 1.5));
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if ((c + r + strip.patternIndex) % 2 === 0) {
        ctx.beginPath();
        ctx.moveTo(c * cw, r * ch);
        ctx.lineTo((c + 1) * cw, r * ch);
        ctx.lineTo((c + 0.5) * cw, (r + 1) * ch);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(c * cw, (r + 1) * ch);
        ctx.lineTo((c + 1) * cw, (r + 1) * ch);
        ctx.lineTo((c + 0.5) * cw, r * ch);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Subtle woven border
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
}

export function createRugStripMesh(
  strip: RugStripDef,
  theme: ApartmentThemeConfig
): { group: THREE.Group; canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; mat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  group.userData.pickId = strip.id;
  group.userData.pickKind = 'rug';

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  paintRugCanvas(canvas, strip, theme);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.9,
    metalness: 0.0,
  });

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(strip.w, 0.024, strip.h), mat);
  mesh.position.y = 0.014;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  group.add(mesh);

  return { group, canvas, texture, mat };
}
