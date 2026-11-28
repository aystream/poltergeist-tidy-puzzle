import * as THREE from 'three';
import {
  ApartmentThemeConfig,
  FurnitureStyleConfig,
  GhostSkinConfig,
  LevelDef,
} from '../types';
import {
  applyFurnitureStyleToMaterials,
  createFurnitureMaterials,
  createFurnitureMesh,
  createRugStripMesh,
  FurnitureMaterialSet,
  paintRugCanvas,
} from './furnitureMeshes';
import { GhostMascot3D } from './ghostMesh';
import { buildRoomVisuals, RoomVisualBundle } from './roomBuilder';
import { VfxManager } from './vfxManager';

export interface RugVisualRecord {
  group: THREE.Group;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  mat: THREE.MeshStandardMaterial;
  def: LevelDef['rugs'][number];
}

export class SceneManager {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly vfx = new VfxManager();
  readonly ghost: GhostMascot3D;

  private container: HTMLElement;
  private dirLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private levelGroup = new THREE.Group();
  private roomBundle: RoomVisualBundle | null = null;
  private furnitureMats: FurnitureMaterialSet | null = null;
  private furnitureMeshes = new Map<string, THREE.Group>();
  private rugRecords = new Map<string, RugVisualRecord>();
  private currentLevel: LevelDef | null = null;

  private baseCenter = new THREE.Vector3(0, 0, 0);
  private baseDist = 18;
  private camFocusPos = new THREE.Vector2(0, 0);
  private camHasFocus = false;
  private camCurrentLook = new THREE.Vector3(0, 0, 0);
  private camCurrentPos = new THREE.Vector3(0, 18, 2.4);

  private raycaster = new THREE.Raycaster();
  private floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private ndcVec = new THREE.Vector2();
  private hitPoint = new THREE.Vector3();
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    initialSkin: GhostSkinConfig,
    initialTheme: ApartmentThemeConfig
  ) {
    this.container = container;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    const w = Math.max(320, container.clientWidth || window.innerWidth);
    const h = Math.max(320, container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.2, 120);

    this.hemiLight = new THREE.HemisphereLight('#fffdf8', '#526282', 1.15);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight('#fff5e6', 1.55);
    this.dirLight.position.set(5.5, 16, 6.5);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1536, 1536);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 40;
    const d = 10;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.scene.add(this.levelGroup);
    this.scene.add(this.vfx.group);

    this.ghost = new GhostMascot3D(initialSkin);
    this.ghost.group.visible = false;
    this.scene.add(this.ghost.group);

    this.applyBackdropTheme(initialTheme);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(container);
    }
    window.addEventListener('resize', this.onWindowResize);
  }

  private onWindowResize = (): void => {
    this.handleResize();
  };

  handleResize(): void {
    const w = Math.max(240, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.recomputeCameraFraming();
  }

  private recomputeCameraFraming(): void {
    if (!this.currentLevel) return;
    const b = this.currentLevel.bounds;
    const width = b.maxX - b.minX + 1.35;
    const height = b.maxY - b.minY + 1.35;
    this.baseCenter.set((b.minX + b.maxX) * 0.5, 0, (b.minY + b.maxY) * 0.5);

    const aspect = Math.max(0.35, this.camera.aspect);
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfFov = Math.tan(fovRad * 0.5);
    const safeVertical = aspect < 0.85 ? 0.72 : 0.79;
    const safeHorizontal = aspect < 0.85 ? 0.90 : 0.84;

    const distV = (height * 0.5) / (tanHalfFov * safeVertical);
    const distH = (width * 0.5) / (tanHalfFov * aspect * safeHorizontal);
    this.baseDist = Math.max(distV, distH) * 1.04;
  }

  loadLevel(
    level: LevelDef,
    theme: ApartmentThemeConfig,
    furnitureStyle: FurnitureStyleConfig
  ): void {
    this.clearLevel();
    this.currentLevel = level;
    this.applyBackdropTheme(theme);

    this.roomBundle = buildRoomVisuals(level, theme);
    this.levelGroup.add(this.roomBundle.group);

    this.furnitureMats = createFurnitureMaterials(furnitureStyle);

    for (const rug of level.rugs) {
      const rec = createRugStripMesh(rug, theme);
      rec.group.position.set(rug.targetX, 0, rug.targetY);
      this.levelGroup.add(rec.group);
      this.rugRecords.set(rug.id, { ...rec, def: rug });
    }

    for (const item of level.furniture) {
      const mesh = createFurnitureMesh(item.id, item.type, this.furnitureMats);
      mesh.position.set(item.targetX, 0, item.targetY);
      this.levelGroup.add(mesh);
      this.furnitureMeshes.set(item.id, mesh);
    }

    this.recomputeCameraFraming();
    this.camCurrentLook.copy(this.baseCenter);
    this.camCurrentPos.set(
      this.baseCenter.x,
      this.baseDist,
      this.baseCenter.z + this.baseDist * 0.14
    );
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);

    this.dirLight.target.position.copy(this.baseCenter);
    this.dirLight.position.set(this.baseCenter.x + 5, 16, this.baseCenter.z + 6);
    const shadowHalf = Math.max(
      level.bounds.maxX - level.bounds.minX,
      level.bounds.maxY - level.bounds.minY
    ) * 0.72;
    this.dirLight.shadow.camera.left = -shadowHalf;
    this.dirLight.shadow.camera.right = shadowHalf;
    this.dirLight.shadow.camera.top = shadowHalf;
    this.dirLight.shadow.camera.bottom = -shadowHalf;
    this.dirLight.shadow.camera.updateProjectionMatrix();
  }

  applyBackdropTheme(theme: ApartmentThemeConfig): void {
    this.container.style.background = `radial-gradient(circle at 50% 35%, ${theme.bgTopColor} 0%, ${theme.bgBottomColor} 100%)`;
    this.roomBundle?.applyTheme(theme);
    for (const rec of this.rugRecords.values()) {
      paintRugCanvas(rec.canvas, rec.def, theme);
      rec.texture.needsUpdate = true;
    }
  }

  applyFurnitureStyle(style: FurnitureStyleConfig): void {
    if (this.furnitureMats) {
      applyFurnitureStyleToMaterials(this.furnitureMats, style);
    }
  }

  applyGhostSkin(skin: GhostSkinConfig): void {
    this.ghost.applySkin(skin);
  }

  getItemMesh(id: string): THREE.Group | undefined {
    return this.furnitureMeshes.get(id) ?? this.rugRecords.get(id)?.group;
  }

  getFurnitureMeshes(): THREE.Group[] {
    return Array.from(this.furnitureMeshes.values());
  }

  getDoorMesh(id: string): THREE.Group | undefined {
    return this.roomBundle?.doorMeshes.get(id);
  }

  setSilhouetteState(id: string, opts: { highlighted?: boolean; matched?: boolean }): void {
    this.roomBundle?.setSilhouetteState(id, opts);
  }

  setCameraFocus(active: boolean, x = 0, z = 0): void {
    this.camHasFocus = active;
    if (active) {
      this.camFocusPos.set(x, z);
    }
  }

  updateCamera(dt: number): void {
    const targetLookX = this.camHasFocus
      ? THREE.MathUtils.lerp(this.baseCenter.x, this.camFocusPos.x, 0.24)
      : this.baseCenter.x;
    const targetLookZ = this.camHasFocus
      ? THREE.MathUtils.lerp(this.baseCenter.z, this.camFocusPos.y, 0.24)
      : this.baseCenter.z;
    const targetDist = this.camHasFocus ? this.baseDist * 0.9 : this.baseDist;

    const k = 1 - Math.exp(-7.5 * dt);
    this.camCurrentLook.x = THREE.MathUtils.lerp(this.camCurrentLook.x, targetLookX, k);
    this.camCurrentLook.z = THREE.MathUtils.lerp(this.camCurrentLook.z, targetLookZ, k);

    const desiredPos = new THREE.Vector3(
      this.camCurrentLook.x,
      targetDist,
      this.camCurrentLook.z + targetDist * 0.14
    );
    this.camCurrentPos.lerp(desiredPos, k);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
  }

  private updateNdc(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndcVec.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.ndcVec.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  }

  screenToFloor(clientX: number, clientY: number): { x: number; y: number } | null {
    this.updateNdc(clientX, clientY);
    this.raycaster.setFromCamera(this.ndcVec, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.floorPlane, this.hitPoint);
    if (!hit) return null;
    return { x: hit.x, y: hit.z };
  }

  raycastPick(
    clientX: number,
    clientY: number
  ): { id: string; kind: 'furniture' | 'rug' } | null {
    this.updateNdc(clientX, clientY);
    this.raycaster.setFromCamera(this.ndcVec, this.camera);

    const furnRoots = Array.from(this.furnitureMeshes.values());
    const furnHits = this.raycaster.intersectObjects(furnRoots, true);
    if (furnHits.length > 0) {
      const id = this.findPickId(furnHits[0].object);
      if (id) return { id, kind: 'furniture' };
    }

    const rugRoots = Array.from(this.rugRecords.values()).map((r) => r.group);
    const rugHits = this.raycaster.intersectObjects(rugRoots, true);
    if (rugHits.length > 0) {
      const id = this.findPickId(rugHits[0].object);
      if (id) return { id, kind: 'rug' };
    }

    return null;
  }

  private findPickId(obj: THREE.Object3D | null): string | null {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (typeof cur.userData?.pickId === 'string') {
        return cur.userData.pickId;
      }
      cur = cur.parent;
    }
    return null;
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  private clearLevel(): void {
    this.vfx.clear();
    if (this.roomBundle) {
      this.levelGroup.remove(this.roomBundle.group);
      this.roomBundle.dispose();
      this.roomBundle = null;
    }
    for (const mesh of this.furnitureMeshes.values()) {
      this.levelGroup.remove(mesh);
      mesh.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          (o as THREE.Mesh).geometry.dispose();
        }
      });
    }
    this.furnitureMeshes.clear();

    if (this.furnitureMats) {
      Object.values(this.furnitureMats).forEach((m) => {
        if (Array.isArray(m)) m.forEach((bm) => bm.dispose());
        else m.dispose();
      });
      this.furnitureMats = null;
    }

    for (const rec of this.rugRecords.values()) {
      this.levelGroup.remove(rec.group);
      rec.group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          (o as THREE.Mesh).geometry.dispose();
        }
      });
      rec.mat.dispose();
      rec.texture.dispose();
    }
    this.rugRecords.clear();
  }

  dispose(): void {
    this.clearLevel();
    window.removeEventListener('resize', this.onWindowResize);
    this.resizeObserver?.disconnect();
    this.renderer.dispose();
  }
}
