import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface RingWave {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxRadius: number;
}

export class VfxManager {
  readonly group = new THREE.Group();
  private particles: Particle[] = [];
  private rings: RingWave[] = [];
  private sharedGeo = new THREE.OctahedronGeometry(0.11, 0);
  private liftHalo: THREE.Mesh;
  private selectionHalo: THREE.Mesh;
  private selectionBaseScale = 1;
  private hintGroup = new THREE.Group();
  private hintDots: THREE.Mesh[] = [];
  private hintActive = false;
  private hintFrom = new THREE.Vector2();
  private hintTo = new THREE.Vector2();
  private hintTimer = 0;

  constructor() {
    const haloGeo = new THREE.RingGeometry(0.55, 0.72, 28);
    haloGeo.rotateX(-Math.PI * 0.5);
    this.liftHalo = new THREE.Mesh(
      haloGeo,
      new THREE.MeshBasicMaterial({
        color: '#5cf2ff',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      })
    );
    this.liftHalo.visible = false;
    this.liftHalo.position.y = 0.06;
    this.group.add(this.liftHalo);

    const selGeo = new THREE.RingGeometry(0.68, 0.82, 32);
    selGeo.rotateX(-Math.PI * 0.5);
    this.selectionHalo = new THREE.Mesh(
      selGeo,
      new THREE.MeshBasicMaterial({
        color: '#5ce1ff',
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
      })
    );
    this.selectionHalo.visible = false;
    this.selectionHalo.position.y = 0.056;
    this.group.add(this.selectionHalo);

    // Hint glowing chevrons / dots
    const dotGeo = new THREE.SphereGeometry(0.13, 10, 8);
    const dotMat = new THREE.MeshBasicMaterial({
      color: '#ffe066',
      transparent: true,
      opacity: 0.92,
    });
    for (let i = 0; i < 6; i++) {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      this.hintGroup.add(dot);
      this.hintDots.push(dot);
    }
    this.hintGroup.visible = false;
    this.group.add(this.hintGroup);
  }

  spawnBurst(x: number, y: number, z: number, colorHex: string, count = 14, spread = 2.6): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.sharedGeo, mat);
      mesh.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.8) * spread;
      const scale = 0.65 + Math.random() * 0.9;
      mesh.scale.setScalar(scale);
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: 1.5 + Math.random() * 2.5,
        vz: Math.sin(a) * spd,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        baseScale: scale,
      });
    }
  }

  spawnRing(x: number, z: number, colorHex = '#66ffaa', maxRadius = 1.35): void {
    const geo = new THREE.RingGeometry(0.4, 0.56, 28);
    geo.rotateX(-Math.PI * 0.5);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.058, z);
    this.group.add(mesh);
    this.rings.push({
      mesh,
      life: 0,
      maxLife: 0.45,
      maxRadius,
    });
  }

  setLiftHalo(active: boolean, x = 0, z = 0, scale = 1.0): void {
    this.liftHalo.visible = active;
    if (active) {
      this.liftHalo.position.set(x, 0.06, z);
      this.liftHalo.scale.setScalar(scale);
    }
  }

  setSelectionHalo(
    active: boolean,
    x = 0,
    z = 0,
    scale = 1.0,
    colorHex = '#5ce1ff'
  ): void {
    this.selectionHalo.visible = active;
    if (active) {
      this.selectionHalo.position.set(x, 0.056, z);
      this.selectionBaseScale = scale;
      (this.selectionHalo.material as THREE.MeshBasicMaterial).color.set(colorHex);
    }
  }

  showHint(fromX: number, fromZ: number, toX: number, toZ: number): void {
    this.hintFrom.set(fromX, fromZ);
    this.hintTo.set(toX, toZ);
    this.hintActive = true;
    this.hintTimer = 6.0;
    this.hintGroup.visible = true;
  }

  hideHint(): void {
    this.hintActive = false;
    this.hintGroup.visible = false;
  }

  update(dt: number, elapsed: number): void {
    if (this.liftHalo.visible) {
      const pulse = 1 + Math.sin(elapsed * 8) * 0.08;
      this.liftHalo.scale.multiplyScalar(pulse / Math.max(0.001, this.liftHalo.scale.x) * Math.max(0.8, this.liftHalo.scale.x));
      this.liftHalo.rotation.y += dt * 2.5;
    }

    if (this.selectionHalo.visible) {
      const pulse = 1 + Math.sin(elapsed * 7) * 0.06;
      this.selectionHalo.scale.setScalar(this.selectionBaseScale * pulse);
      this.selectionHalo.rotation.y += dt * 1.4;
    }

    if (this.hintActive) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0) {
        this.hideHint();
      } else {
        for (let i = 0; i < this.hintDots.length; i++) {
          const frac = ((elapsed * 0.75 + i / this.hintDots.length) % 1);
          const px = THREE.MathUtils.lerp(this.hintFrom.x, this.hintTo.x, frac);
          const pz = THREE.MathUtils.lerp(this.hintFrom.y, this.hintTo.y, frac);
          const py = 0.65 + Math.sin(frac * Math.PI) * 1.1;
          const dot = this.hintDots[i];
          dot.position.set(px, py, pz);
          dot.scale.setScalar(0.65 + Math.sin(frac * Math.PI) * 0.65);
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const k = p.life / p.maxLife;
      p.vy -= 5.8 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 6;
      p.mesh.rotation.y += dt * 5;
      p.mesh.scale.setScalar(p.baseScale * (1 - k));
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - k;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.group.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const k = r.life / r.maxLife;
      const ease = 1 - Math.pow(1 - k, 2);
      r.mesh.scale.setScalar(0.6 + ease * r.maxRadius);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - k);
    }
  }

  clear(): void {
    this.hideHint();
    this.setLiftHalo(false);
    this.setSelectionHalo(false);
    for (const p of this.particles) {
      this.group.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
    for (const r of this.rings) {
      this.group.remove(r.mesh);
      r.mesh.geometry.dispose();
      (r.mesh.material as THREE.Material).dispose();
    }
    this.rings = [];
  }
}
