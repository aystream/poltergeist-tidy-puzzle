import * as THREE from 'three';
import { GhostSkinConfig } from '../types';

export class GhostMascot3D {
  readonly group = new THREE.Group();
  private bodyMesh: THREE.Mesh;
  private bodyMat: THREE.MeshStandardMaterial;
  private accessoryGroup = new THREE.Group();
  private auraLight: THREE.PointLight;
  private leftArm: THREE.Mesh;
  private rightArm: THREE.Mesh;

  constructor(skin: GhostSkinConfig) {
    this.bodyMat = new THREE.MeshStandardMaterial({
      color: skin.bodyColor,
      emissive: skin.emissiveColor,
      emissiveIntensity: 0.25,
      roughness: 0.35,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    // Smooth curved bell-shaped ghost body using LatheGeometry (points ordered bottom -> top for outward normals)
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const y = -0.3 + u * 0.55;
      const r = 0.56 - u * 0.14;
      pts.push(new THREE.Vector2(r, y));
    }
    for (let i = 1; i <= 10; i++) {
      const u = i / 10;
      const ang = u * Math.PI * 0.5;
      const y = 0.25 + Math.sin(ang) * 0.56;
      const r = Math.max(0.0, Math.cos(ang) * 0.42);
      pts.push(new THREE.Vector2(r, y));
    }
    const geo = new THREE.LatheGeometry(pts, 28);
    geo.computeVertexNormals();
    this.bodyMesh = new THREE.Mesh(geo, this.bodyMat);
    this.bodyMesh.castShadow = true;
    this.group.add(this.bodyMesh);

    // Wavy skirt lobes around the bottom hem
    const lobeGeo = new THREE.SphereGeometry(0.16, 12, 10);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lobe = new THREE.Mesh(lobeGeo, this.bodyMat);
      lobe.position.set(Math.cos(a) * 0.42, -0.32, Math.sin(a) * 0.42);
      lobe.scale.set(1.0, 0.85, 1.0);
      this.group.add(lobe);
    }

    // Expressive eyes & "O" mouth
    const faceMat = new THREE.MeshStandardMaterial({ color: '#1b2234', roughness: 0.2 });
    const eyeGeo = new THREE.SphereGeometry(0.065, 12, 10);
    const leftEye = new THREE.Mesh(eyeGeo, faceMat);
    leftEye.position.set(-0.14, 0.36, 0.39);
    leftEye.scale.set(0.9, 1.25, 0.7);
    const rightEye = new THREE.Mesh(eyeGeo, faceMat);
    rightEye.position.set(0.14, 0.36, 0.39);
    rightEye.scale.set(0.9, 1.25, 0.7);
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), faceMat);
    mouth.position.set(0, 0.16, 0.43);
    mouth.scale.set(0.85, 1.25, 0.6);
    this.group.add(leftEye, rightEye, mouth);

    // Cute floating arms
    const armGeo = new THREE.CapsuleGeometry(0.09, 0.22, 6, 10);
    this.leftArm = new THREE.Mesh(armGeo, this.bodyMat);
    this.leftArm.position.set(-0.48, 0.12, 0.12);
    this.leftArm.rotation.z = 0.65;
    this.rightArm = new THREE.Mesh(armGeo, this.bodyMat);
    this.rightArm.position.set(0.48, 0.12, 0.12);
    this.rightArm.rotation.z = -0.65;
    this.group.add(this.leftArm, this.rightArm);

    this.group.add(this.accessoryGroup);

    this.auraLight = new THREE.PointLight(skin.emissiveColor, 1.8, 5.5);
    this.auraLight.position.set(0, 0.4, 0.4);
    this.group.add(this.auraLight);

    this.group.scale.setScalar(1.32);
    this.group.rotation.x = -0.72;
    this.applySkin(skin);
  }

  applySkin(skin: GhostSkinConfig): void {
    this.bodyMat.color.set(skin.bodyColor);
    this.bodyMat.emissive.set(skin.emissiveColor);
    this.auraLight.color.set(skin.emissiveColor);

    while (this.accessoryGroup.children.length > 0) {
      this.accessoryGroup.remove(this.accessoryGroup.children[0]);
    }

    const accentMat = new THREE.MeshStandardMaterial({
      color: skin.accentColor,
      roughness: 0.35,
      metalness: 0.25,
      emissive: skin.accessory === 'cyber_visor' ? skin.accentColor : '#000000',
      emissiveIntensity: skin.accessory === 'cyber_visor' ? 0.8 : 0,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#ffd257',
      roughness: 0.25,
      metalness: 0.65,
      emissive: '#f59f00',
      emissiveIntensity: 0.2,
    });

    if (skin.accessory === 'cat_ears') {
      const earGeo = new THREE.ConeGeometry(0.15, 0.34, 4);
      const l = new THREE.Mesh(earGeo, this.bodyMat);
      l.position.set(-0.24, 0.86, 0.02);
      l.rotation.z = 0.32;
      const r = new THREE.Mesh(earGeo, this.bodyMat);
      r.position.set(0.24, 0.86, 0.02);
      r.rotation.z = -0.32;
      const innerGeo = new THREE.ConeGeometry(0.08, 0.2, 4);
      const li = new THREE.Mesh(innerGeo, accentMat);
      li.position.set(-0.24, 0.85, 0.06);
      li.rotation.z = 0.32;
      const ri = new THREE.Mesh(innerGeo, accentMat);
      ri.position.set(0.24, 0.85, 0.06);
      ri.rotation.z = -0.32;
      this.accessoryGroup.add(l, r, li, ri);
    } else if (skin.accessory === 'pirate_hat') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, 0.08, 3), accentMat);
      brim.position.set(0, 0.78, 0.02);
      brim.rotation.y = Math.PI / 6;
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), accentMat);
      crown.position.set(0, 0.88, 0.02);
      const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), goldMat);
      emblem.position.set(0, 0.88, 0.31);
      this.accessoryGroup.add(brim, crown, emblem);
    } else if (skin.accessory === 'crown') {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.24, 0.16, 16), goldMat);
      ring.position.set(0, 0.86, 0.0);
      this.accessoryGroup.add(ring);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 6), goldMat);
        spike.position.set(Math.cos(a) * 0.22, 0.99, Math.sin(a) * 0.22);
        this.accessoryGroup.add(spike);
      }
    } else if (skin.accessory === 'cyber_visor') {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.18), accentMat);
      visor.position.set(0, 0.37, 0.41);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), goldMat);
      ant.position.set(0.18, 0.92, 0);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), accentMat);
      tip.position.set(0.18, 1.08, 0);
      this.accessoryGroup.add(visor, ant, tip);
    } else if (skin.accessory === 'witch_hat') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.06, 20), accentMat);
      brim.position.set(0, 0.78, 0);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.1, 16), goldMat);
      band.position.set(0, 0.85, 0);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.64, 16), accentMat);
      cone.position.set(0, 1.15, -0.02);
      cone.rotation.x = -0.14;
      this.accessoryGroup.add(brim, band, cone);
    }
  }

  update(time: number): void {
    const bob = Math.sin(time * 3.1) * 0.12;
    this.bodyMesh.position.y = bob * 0.25;
    this.leftArm.rotation.z = 0.65 + Math.sin(time * 4.2) * 0.18;
    this.rightArm.rotation.z = -0.65 - Math.sin(time * 4.2) * 0.18;
    this.group.rotation.z = Math.sin(time * 2.1) * 0.08;
  }
}
