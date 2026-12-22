import * as THREE from 'three';
import { mergeStaticMeshesByMaterial } from '../spatial/StaticMeshBatcher.js';
import { ResourceScope } from '../../resources/ResourceScope.js';
import {
  createLanternGlowMaterials,
  createLanternHaloGeometry,
  updateLanternGlowMaterials,
} from './StoneLanternBuilder.js';

function createNoiseCanvas(
  size: number,
  baseRGB: [number, number, number],
  variance: number,
  mossAmount = 0.12,
  cracks = true
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = `rgb(${baseRGB[0]},${baseRGB[1]},${baseRGB[2]})`;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < size * 16; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 5 + 1;
    const v = (Math.random() - 0.5) * variance;
    ctx.fillStyle = `rgba(${Math.max(0, baseRGB[0] + v)},${Math.max(0, baseRGB[1] + v)},${Math.max(0, baseRGB[2] + v)}, 0.35)`;
    ctx.fillRect(x, y, r, r);
  }

  if (mossAmount > 0) {
    const count = Math.floor(size * mossAmount);
    for (let i = 0; i < count; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const rad = Math.random() * 20 + 6;
      const grad = ctx.createRadialGradient(x, y, 1, x, y, rad);
      grad.addColorStop(0, 'rgba(72, 92, 52, 0.48)');
      grad.addColorStop(1, 'rgba(72, 92, 52, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (cracks) {
    ctx.strokeStyle = 'rgba(28, 30, 34, 0.3)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 14; i++) {
      let x = Math.random() * size;
      let y = Math.random() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (Math.random() - 0.5) * 40;
        y += (Math.random() - 0.5) * 40;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  return canvas;
}

function createRoofTileTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = createNoiseCanvas(size, [42, 66, 65], 18, 0.1, false);
  const ctx = canvas.getContext('2d')!;
  for (let x = 0; x < size; x += 14) {
    ctx.fillStyle = 'rgba(14, 22, 22, 0.48)';
    ctx.fillRect(x, 0, 3, size);
    ctx.fillStyle = 'rgba(98, 128, 122, 0.16)';
    ctx.fillRect(x + 3, 0, 3, size);
  }
  for (let y = 0; y < size; y += 20) {
    ctx.fillStyle = 'rgba(15, 18, 24, 0.38)';
    ctx.fillRect(0, y, size, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWindowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size * 0.72);
  grad.addColorStop(0, '#ffe3a3');
  grad.addColorStop(0.65, '#e89d42');
  grad.addColorStop(1, '#9e531c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#382419';
  ctx.lineWidth = 10;
  for (let i = 0; i <= size; i += 42) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createIrregularRockGeo(radius: number): THREE.DodecahedronGeometry {
  const geo = new THREE.DodecahedronGeometry(radius, 0);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const offsetMap = new Map<string, number>();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (!offsetMap.has(key)) {
      offsetMap.set(key, 0.7 + Math.random() * 0.6);
    }
    v.multiplyScalar(offsetMap.get(key)!);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export class TangKinhPagodaBuilder {
  private static windowMatRef: THREE.MeshStandardMaterial | null = null;
  private static lanternMatRef: THREE.MeshStandardMaterial | null = null;
  private static lanternHaloMatRef: THREE.MeshBasicMaterial | null = null;
  private static lanternLights: THREE.PointLight[] = [];

  public static update(nightFactor: number): void {
    const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
    const nightGlow = updateLanternGlowMaterials({ haloMat: this.lanternHaloMatRef }, nf);
    if (this.windowMatRef) {
      this.windowMatRef.emissiveIntensity = nightGlow * 2.8;
    }
    if (this.lanternMatRef) {
      this.lanternMatRef.emissiveIntensity = nightGlow * 3.4;
    }
    const lightInt = nightGlow * 2.8;
    for (let i = 0; i < this.lanternLights.length; i++) {
      this.lanternLights[i].intensity = lightInt;
      this.lanternLights[i].visible = lightInt > 0.02;
    }
  }

  public static build(
    scene: THREE.Scene,
    scope: ResourceScope,
    pos: { x: number; y: number; z: number },
    rotY = 0,
    scale = 0.81
  ): THREE.Group {
    const pagoda = new THREE.Group();
    pagoda.name = 'tang_kinh_cac_pagoda';
    pagoda.position.set(pos.x, pos.y, pos.z);
    pagoda.rotation.y = rotY;
    pagoda.scale.setScalar(scale);

    const SIDES = 8;
    const lights: THREE.PointLight[] = [];

    const stoneTex = new THREE.CanvasTexture(createNoiseCanvas(512, [142, 144, 142], 32, 0.14, true));
    stoneTex.colorSpace = THREE.SRGBColorSpace;
    const stoneMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9, metalness: 0.04 })
    );

    const darkStoneTex = new THREE.CanvasTexture(createNoiseCanvas(256, [98, 102, 98], 38, 0.25, true));
    darkStoneTex.colorSpace = THREE.SRGBColorSpace;
    const boulderMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({ map: darkStoneTex, roughness: 0.94, metalness: 0.02, flatShading: true })
    );

    const plasterTex = new THREE.CanvasTexture(createNoiseCanvas(256, [206, 200, 190], 18, 0.06, true));
    plasterTex.colorSpace = THREE.SRGBColorSpace;
    const plasterMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({ map: plasterTex, roughness: 0.9, metalness: 0.02 })
    );

    const woodMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x452d20, roughness: 0.85, metalness: 0.04 })
    );
    const roofMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({ map: createRoofTileTexture(), roughness: 0.78, metalness: 0.14 })
    );
    const ridgeStoneMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x8d9395, roughness: 0.86, metalness: 0.05 })
    );
    const windowMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        map: createWindowTexture(),
        emissive: 0xe3943b,
        emissiveIntensity: 0.9,
        roughness: 0.55
      })
    );
    const lanternMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffdf99,
        emissive: 0xffa63d,
        emissiveIntensity: 0,
        roughness: 0.4
      })
    );
    const { haloMat: lanternHaloMat } = createLanternGlowMaterials(scope);
    const lanternHaloGeo = scope.trackGeometry(createLanternHaloGeometry(1.1));

    this.windowMatRef = windowMat;
    this.lanternMatRef = lanternMat;
    this.lanternHaloMatRef = lanternHaloMat;
    this.lanternLights = lights;

    // A. Nền móng đá bát giác, bậc thang & lan can đá
    const baseRadius = 5.4;
    const baseHeight = 1.65;

    const foundation = new THREE.Mesh(
      new THREE.CylinderGeometry(baseRadius, baseRadius + 0.35, baseHeight, SIDES),
      stoneMat
    );
    foundation.position.y = baseHeight / 2;
    foundation.rotation.y = Math.PI / 8;
    foundation.receiveShadow = true;
    foundation.castShadow = true;
    foundation.userData.isWalkable = true;
    pagoda.add(foundation);

    const deckCap = new THREE.Mesh(
      new THREE.CylinderGeometry(baseRadius + 0.18, baseRadius + 0.12, 0.24, SIDES),
      ridgeStoneMat
    );
    deckCap.position.y = baseHeight + 0.1;
    deckCap.rotation.y = Math.PI / 8;
    deckCap.receiveShadow = true;
    deckCap.userData.isWalkable = true;
    pagoda.add(deckCap);

    const stairAngles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];

    // Đá tảng rêu phong quanh chân móng (né 4 cầu thang)
    const rockCount = 34;
    for (let i = 0; i < rockCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const dirX = Math.cos(a);
      const dirZ = Math.sin(a);

      const hitsStair = stairAngles.some((ang) => {
        const stairDirX = Math.sin(ang);
        const stairDirZ = Math.cos(ang);
        return dirX * stairDirX + dirZ * stairDirZ > Math.cos(0.42);
      });
      if (hitsStair) continue;

      const isSmall = Math.random() > 0.6;
      const rad = isSmall ? 0.25 + Math.random() * 0.25 : 0.45 + Math.random() * 0.45;
      const r = baseRadius + 0.18 + Math.random() * (isSmall ? 0.95 : 0.65);

      const rock = new THREE.Mesh(createIrregularRockGeo(rad), boulderMat);
      rock.scale.set(0.75 + Math.random() * 0.9, 0.45 + Math.random() * 0.65, 0.75 + Math.random() * 0.9);
      rock.position.set(dirX * r, rad * 0.35, dirZ * r);
      rock.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      rock.castShadow = true;
      rock.receiveShadow = true;
      rock.userData.noPlayerCollision = true;
      pagoda.add(rock);
    }

    // 4 dãy bậc thang đá + dốc đi bộ mượt (isStairRamp)
    stairAngles.forEach((ang) => {
      const stairGroup = new THREE.Group();
      stairGroup.rotation.y = ang;
      const steps = 6;
      const stairW = 2.1;
      const topH = baseHeight + 0.22;
      for (let s = 0; s < steps; s++) {
        const stepH = topH / steps;
        const stepMesh = new THREE.Mesh(
          new THREE.BoxGeometry(stairW, stepH * (steps - s), 0.42),
          stoneMat
        );
        stepMesh.position.set(0, (stepH * (steps - s)) / 2, baseRadius - 0.15 + s * 0.36);
        stepMesh.castShadow = true;
        stepMesh.receiveShadow = true;
        stepMesh.userData.noPlayerCollision = true;
        stepMesh.userData.isStairVisual = true;
        stairGroup.add(stepMesh);
      }

      // Dốc tàng hình đi bộ mượt lên nền tháp
      const zBot = baseRadius - 0.15 + (steps - 1) * 0.36 + 0.24;
      const zTop = baseRadius - 0.45;
      const rampRun = zBot - zTop;
      const rampLen = Math.hypot(rampRun, topH);
      const rampAngle = Math.atan2(topH, rampRun);
      const rampThick = 0.22;
      const rampMesh = new THREE.Mesh(
        new THREE.BoxGeometry(stairW + 0.1, rampThick, rampLen),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      const midY = topH * 0.5 + (topH / steps) * 0.45;
      const midZ = (zBot + zTop) * 0.5;
      rampMesh.position.set(0, midY - (rampThick * 0.5) * Math.cos(rampAngle), midZ - (rampThick * 0.5) * Math.sin(rampAngle));
      rampMesh.rotation.x = rampAngle;
      rampMesh.userData.isWalkable = true;
      rampMesh.userData.isStairRamp = true;
      rampMesh.userData.isCameraCollider = false;
      stairGroup.add(rampMesh);

      [-stairW / 2 - 0.16, stairW / 2 + 0.16].forEach((sx) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.9, 2.35), ridgeStoneMat);
        wall.position.set(sx, 0.72, baseRadius + 0.85);
        wall.rotation.x = 0.58;
        wall.castShadow = true;
        wall.userData.noPlayerCollision = true;
        stairGroup.add(wall);
      });
      pagoda.add(stairGroup);
    });

    // Lan can đá quanh 8 cạnh bệ móng
    const railR = baseRadius - 0.15;
    for (let i = 0; i < SIDES; i++) {
      const a1 = (i / SIDES) * Math.PI * 2 + Math.PI / 8;
      const a2 = ((i + 1) / SIDES) * Math.PI * 2 + Math.PI / 8;
      const midA = (a1 + a2) / 2;

      const px = Math.cos(a1) * railR;
      const pz = Math.sin(a1) * railR;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 0.32), ridgeStoneMat);
      post.position.set(px, baseHeight + 0.62, pz);
      post.castShadow = true;
      post.userData.noPlayerCollision = true;
      pagoda.add(post);

      const postCap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), ridgeStoneMat);
      postCap.position.set(px, baseHeight + 1.15, pz);
      postCap.userData.noPlayerCollision = true;
      pagoda.add(postCap);

      const isStairSide = stairAngles.some((ang) => {
        const stairDirX = Math.sin(ang);
        const stairDirZ = Math.cos(ang);
        const dirX = Math.cos(midA);
        const dirZ = Math.sin(midA);
        return dirX * stairDirX + dirZ * stairDirZ > Math.cos(Math.PI / 8);
      });
      if (!isStairSide) {
        const p1 = new THREE.Vector3(Math.cos(a1) * railR, baseHeight + 0.85, Math.sin(a1) * railR);
        const p2 = new THREE.Vector3(Math.cos(a2) * railR, baseHeight + 0.85, Math.sin(a2) * railR);
        const len = p1.distanceTo(p2);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, 0.18), ridgeStoneMat);
        bar.position.copy(p1).add(p2).multiplyScalar(0.5);
        bar.lookAt(p2);
        bar.rotateY(Math.PI / 2);
        bar.userData.noPlayerCollision = true;
        pagoda.add(bar);

        const panel = new THREE.Mesh(new THREE.BoxGeometry(len * 0.9, 0.42, 0.1), stoneMat);
        panel.position.copy(bar.position);
        panel.position.y -= 0.34;
        panel.rotation.copy(bar.rotation);
        panel.userData.noPlayerCollision = true;
        pagoda.add(panel);
      }
    }

    // B. Mái ngói bát giác cong vút
    const createOctagonalCurvedRoof = (bottomR: number, topR: number, height: number, hasLanterns = true) => {
      const group = new THREE.Group();
      const geo = new THREE.CylinderGeometry(topR, bottomR, height, 8, 8, false);
      const pAttr = geo.attributes.position;

      for (let i = 0; i < pAttr.count; i++) {
        let x = pAttr.getX(i);
        let y = pAttr.getY(i);
        let z = pAttr.getZ(i);

        const t = (y + height / 2) / height;
        const curveScale = 1.0 - Math.sin(t * Math.PI) * 0.22;
        x *= curveScale;
        z *= curveScale;

        const r = Math.sqrt(x * x + z * z);
        if (t < 0.25 && r > bottomR * 0.82) {
          y += (1 - t / 0.25) * 0.35;
        }
        pAttr.setXYZ(i, x, y + height / 2, z);
      }
      geo.computeVertexNormals();
      const roofMesh = new THREE.Mesh(geo, roofMat);
      roofMesh.rotation.y = Math.PI / 8;
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      group.add(roofMesh);

      const soffit = new THREE.Mesh(
        new THREE.CylinderGeometry(bottomR * 0.88, bottomR * 0.88, 0.22, SIDES),
        woodMat
      );
      soffit.position.y = 0.05;
      soffit.rotation.y = Math.PI / 8;
      group.add(soffit);

      for (let i = 0; i < SIDES; i++) {
        const ang = (i / SIDES) * Math.PI * 2 + Math.PI / 8;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);

        const pTop = new THREE.Vector3(cos * topR, height + 0.02, sin * topR);
        const pMid = new THREE.Vector3(
          cos * (topR + (bottomR - topR) * 0.55) * 0.82,
          height * 0.38,
          sin * (topR + (bottomR - topR) * 0.55) * 0.82
        );
        const pEave = new THREE.Vector3(cos * (bottomR * 1.05), 0.38, sin * (bottomR * 1.05));
        const pTip = new THREE.Vector3(cos * (bottomR * 1.13), 0.68, sin * (bottomR * 1.13));

        const curve = new THREE.CatmullRomCurve3([pTop, pMid, pEave, pTip]);
        const rib = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.11, 6, false), ridgeStoneMat);
        rib.castShadow = true;
        group.add(rib);

        if (hasLanterns) {
          const attachPt = curve.getPoint(0.86);
          const cordLen = 0.52;

          const hook = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), woodMat);
          hook.position.copy(attachPt);
          group.add(hook);

          const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, cordLen, 5), woodMat);
          cord.position.set(attachPt.x, attachPt.y - cordLen / 2, attachPt.z);
          group.add(cord);

          const capY = attachPt.y - cordLen + 0.02;
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.12, 6), woodMat);
          cap.position.set(attachPt.x, capY, attachPt.z);
          group.add(cap);

          const lampY = capY - 0.22;
          const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.36, 6), lanternMat);
          lamp.position.set(attachPt.x, lampY, attachPt.z);
          group.add(lamp);

          const lampHalo = new THREE.Mesh(lanternHaloGeo, lanternHaloMat);
          lampHalo.position.set(attachPt.x, lampY, attachPt.z);
          lampHalo.userData.isGlowEffect = true;
          group.add(lampHalo);

          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.06, 6), woodMat);
          base.position.set(attachPt.x, lampY - 0.2, attachPt.z);
          group.add(base);
        }
      }

      return group;
    };

    // C. 4 tầng tháp liền mạch
    const tiers = [
      { y: 1.85, coreR: 3.55, h: 3.3, roofBotR: 5.5, roofTopR: 2.65, roofH: 1.95, hasBalcony: true },
      { y: 6.3, coreR: 2.85, h: 2.55, roofBotR: 4.85, roofTopR: 2.15, roofH: 1.85, hasBalcony: true },
      { y: 9.95, coreR: 2.25, h: 2.25, roofBotR: 4.15, roofTopR: 1.7, roofH: 1.7, hasBalcony: true },
      { y: 13.15, coreR: 1.75, h: 1.95, roofBotR: 3.45, roofTopR: 0.25, roofH: 2.1, hasBalcony: true }
    ];

    tiers.forEach((tier, idx) => {
      const tierGroup = new THREE.Group();
      tierGroup.position.y = tier.y;

      const wall = new THREE.Mesh(
        new THREE.CylinderGeometry(tier.coreR, tier.coreR, tier.h, SIDES),
        plasterMat
      );
      wall.position.y = tier.h / 2;
      wall.rotation.y = Math.PI / 8;
      wall.castShadow = true;
      wall.receiveShadow = true;
      tierGroup.add(wall);

      for (let i = 0; i < SIDES; i++) {
        const a = (i / SIDES) * Math.PI * 2 + Math.PI / 8;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, tier.h + 0.1, 8), woodMat);
        col.position.set(Math.cos(a) * (tier.coreR + 0.02), tier.h / 2, Math.sin(a) * (tier.coreR + 0.02));
        col.castShadow = true;
        tierGroup.add(col);

        const faceA = a + Math.PI / 8;
        const faceDist = tier.coreR * Math.cos(Math.PI / 8) + 0.03;
        const winW = tier.coreR * 0.42;
        const winH = idx === 0 ? tier.h * 0.62 : tier.h * 0.56;
        const win = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), windowMat);
        win.position.set(Math.cos(faceA) * faceDist, tier.h * 0.48, Math.sin(faceA) * faceDist);
        win.lookAt(Math.cos(faceA) * (faceDist + 5), tier.h * 0.48, Math.sin(faceA) * (faceDist + 5));
        tierGroup.add(win);

        const frame = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.14, winH + 0.14, 0.06), woodMat);
        frame.position.copy(win.position);
        frame.position.x -= Math.cos(faceA) * 0.04;
        frame.position.z -= Math.sin(faceA) * 0.04;
        frame.rotation.copy(win.rotation);
        tierGroup.add(frame);
      }

      if (tier.hasBalcony) {
        const balR = tier.coreR + 0.42;
        const balFloor = new THREE.Mesh(
          new THREE.CylinderGeometry(balR + 0.08, balR, 0.22, SIDES),
          woodMat
        );
        balFloor.position.y = 0.05;
        balFloor.rotation.y = Math.PI / 8;
        tierGroup.add(balFloor);

        for (let i = 0; i < SIDES; i++) {
          const a1 = (i / SIDES) * Math.PI * 2 + Math.PI / 8;
          const a2 = ((i + 1) / SIDES) * Math.PI * 2 + Math.PI / 8;
          const p1 = new THREE.Vector3(Math.cos(a1) * balR, 0.62, Math.sin(a1) * balR);
          const p2 = new THREE.Vector3(Math.cos(a2) * balR, 0.62, Math.sin(a2) * balR);

          const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 0.12), woodMat);
          post.position.set(p1.x, 0.35, p1.z);
          tierGroup.add(post);

          const rail = new THREE.Mesh(new THREE.BoxGeometry(p1.distanceTo(p2), 0.1, 0.1), woodMat);
          rail.position.copy(p1).add(p2).multiplyScalar(0.5);
          rail.lookAt(p2);
          rail.rotateY(Math.PI / 2);
          tierGroup.add(rail);
        }
      }

      const roof = createOctagonalCurvedRoof(tier.roofBotR, tier.roofTopR, tier.roofH, true);
      roof.position.y = tier.h - 0.12;
      tierGroup.add(roof);

      pagoda.add(tierGroup);
    });

    // D. Bảo đỉnh trên đỉnh mái 4
    const spireGroup = new THREE.Group();
    spireGroup.position.y = 17.0;

    const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 0.55, 8), ridgeStoneMat);
    spireBase.position.y = 0.25;
    spireGroup.add(spireBase);

    const spireNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.85, 8), stoneMat);
    spireNeck.position.y = 0.9;
    spireGroup.add(spireNeck);

    [1.35, 1.7, 2.05].forEach((sy, i) => {
      const r = 0.48 - i * 0.09;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r, 0.18, 8), ridgeStoneMat);
      ring.position.y = sy;
      spireGroup.add(ring);
    });

    const spireTip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.85, 8), ridgeStoneMat);
    spireTip.position.y = 3.05;
    spireTip.castShadow = true;
    spireGroup.add(spireTip);

    pagoda.add(spireGroup);

    // Gắn cờ va chạm thông minh cho toàn tháp
    pagoda.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      if (obj.userData.isGlowEffect) {
        obj.userData.isPlayerObstacle = false;
        obj.userData.isCameraCollider = false;
        return;
      }
      if (obj.userData.noPlayerCollision) {
        obj.userData.isPlayerObstacle = false;
        obj.userData.isCameraCollider = true;
        return;
      }
      if (obj.userData.isStairRamp) {
        obj.userData.isPlayerObstacle = true;
        obj.userData.isWalkable = true;
        obj.userData.isCameraCollider = false;
        return;
      }
      obj.userData.isCameraCollider = true;
      obj.userData.isPlayerObstacle = true;
    });

    mergeStaticMeshesByMaterial(pagoda);
    scene.add(pagoda);
    scope.trackObject(pagoda, true);
    scope.addDisposer(() => {
      this.windowMatRef = null;
      this.lanternMatRef = null;
      this.lanternHaloMatRef = null;
      this.lanternLights = [];
    });
    return pagoda;
  }
}
