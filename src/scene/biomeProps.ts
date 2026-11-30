import * as THREE from 'three';
import { cachedGeo, cachedMat, cachedTexMat } from './assetCache';

/**
 * Volcano Reef Biome Landmarks (all geometries & materials pooled for zero-hitch chunk streaming):
 * 1) Basalt volcanic spire with glowing magma rim
 * 2) Glowing obsidian-amber magma crystal cluster
 * 3) Carved Tiki flame torch post
 */
export function createVolcanoRockMesh(): THREE.Group {
  const g = new THREE.Group();
  const basaltMat = cachedMat('biome:volc:basalt', () =>
    new THREE.MeshStandardMaterial({
      color: 0x3b3335,
      roughness: 0.9,
      metalness: 0.08,
    })
  );
  const magmaMat = cachedMat('biome:volc:magma', () =>
    new THREE.MeshStandardMaterial({
      color: 0xff6b2b,
      emissive: new THREE.Color(0xff4514),
      emissiveIntensity: 0.95,
      roughness: 0.25,
    })
  );

  const mainCone = new THREE.Mesh(
    cachedGeo('biome:volc:cone', () => new THREE.ConeGeometry(2.15, 4.4, 7)),
    basaltMat
  );
  mainCone.position.y = 2.1;
  mainCone.castShadow = true;
  g.add(mainCone);

  const sideRock = new THREE.Mesh(
    cachedGeo('biome:volc:side', () => new THREE.DodecahedronGeometry(1.1, 0)),
    basaltMat
  );
  sideRock.position.set(1.45, 0.72, 0.5);
  sideRock.scale.set(1.2, 0.8, 1.0);
  g.add(sideRock);

  const craterLava = new THREE.Mesh(
    cachedGeo('biome:volc:lava', () => new THREE.CylinderGeometry(0.62, 0.45, 0.35, 8)),
    magmaMat
  );
  craterLava.position.y = 3.95;
  g.add(craterLava);

  const vein = new THREE.Mesh(
    cachedGeo('biome:volc:vein', () => new THREE.BoxGeometry(0.18, 2.3, 0.14)),
    magmaMat
  );
  vein.position.set(0.55, 2.25, 0.58);
  vein.rotation.z = -0.34;
  vein.rotation.x = 0.28;
  g.add(vein);

  return g;
}

export function createVolcanoCrystalMesh(): THREE.Group {
  const g = new THREE.Group();
  const rockMat = cachedMat('biome:volc:rock', () =>
    new THREE.MeshStandardMaterial({ color: 0x2f282b, roughness: 0.88 })
  );
  const crystalMat = cachedMat('biome:volc:crystal', () =>
    new THREE.MeshStandardMaterial({
      color: 0xff8c38,
      emissive: new THREE.Color(0xe64818),
      emissiveIntensity: 0.72,
      roughness: 0.2,
      metalness: 0.25,
    })
  );

  const base = new THREE.Mesh(
    cachedGeo('biome:volc:cbase', () => new THREE.DodecahedronGeometry(0.95, 0)),
    rockMat
  );
  base.position.y = 0.4;
  base.scale.set(1.3, 0.55, 1.2);
  g.add(base);

  const unitShardGeo = cachedGeo('biome:volc:shardUnit', () => new THREE.OctahedronGeometry(1, 0));
  const shards: Array<[number, number, number, number, number, number]> = [
    [0, 1.55, 0, 0.34, 2.5, 0.08],
    [0.52, 1.15, 0.22, 0.24, 1.7, -0.32],
    [-0.48, 1.1, -0.18, 0.22, 1.55, 0.35],
  ];
  for (const [x, y, z, r, h, rz] of shards) {
    const s = new THREE.Mesh(unitShardGeo, crystalMat);
    s.scale.set(r, h * 0.5, r);
    s.position.set(x, y, z);
    s.rotation.z = rz;
    g.add(s);
  }

  return g;
}

export function createTikiTorchMesh(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = cachedMat('biome:tiki:wood', () =>
    new THREE.MeshStandardMaterial({ color: 0x5c3624, roughness: 0.85 })
  );
  const bandMat = cachedMat('biome:tiki:band', () =>
    new THREE.MeshStandardMaterial({ color: 0x2a1d19, roughness: 0.7 })
  );
  const flameOuter = cachedMat('biome:tiki:outer', () =>
    new THREE.MeshStandardMaterial({
      color: 0xff7b29,
      emissive: new THREE.Color(0xff5214),
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  const flameInner = cachedMat('biome:tiki:inner', () =>
    new THREE.MeshBasicMaterial({ color: 0xffe670 })
  );

  const pole = new THREE.Mesh(
    cachedGeo('biome:tiki:pole', () => new THREE.CylinderGeometry(0.16, 0.22, 2.9, 8)),
    woodMat
  );
  pole.position.y = 1.45;
  g.add(pole);

  const cup = new THREE.Mesh(
    cachedGeo('biome:tiki:cup', () => new THREE.CylinderGeometry(0.32, 0.2, 0.45, 8)),
    bandMat
  );
  cup.position.y = 2.95;
  g.add(cup);

  const fire = new THREE.Mesh(
    cachedGeo('biome:tiki:fire', () => new THREE.ConeGeometry(0.3, 0.85, 7)),
    flameOuter
  );
  fire.position.y = 3.55;
  g.add(fire);

  const core = new THREE.Mesh(
    cachedGeo('biome:tiki:core', () => new THREE.ConeGeometry(0.16, 0.48, 6)),
    flameInner
  );
  core.position.y = 3.4;
  g.add(core);

  return g;
}

/**
 * Sakura Harbor Biome Landmarks:
 * 1) Blooming pink cherry blossom tree
 * 2) Iconic coastal vermilion Torii gate
 * 3) Glowing paper lantern pier post
 */
export function createSakuraTreeMesh(shadowTexture: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const barkMat = cachedMat('biome:sakura:bark', () =>
    new THREE.MeshStandardMaterial({ color: 0x5c3e3a, roughness: 0.88 })
  );
  const pinkMat = cachedMat('biome:sakura:pink', () =>
    new THREE.MeshStandardMaterial({ color: 0xffa6c4, roughness: 0.72 })
  );
  const blushMat = cachedMat('biome:sakura:blush', () =>
    new THREE.MeshStandardMaterial({ color: 0xffd1e2, roughness: 0.74 })
  );

  const shadowMat = cachedTexMat(shadowTexture, 'biome:sakura:sh', () =>
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  const shadow = new THREE.Mesh(
    cachedGeo('biome:sakura:shGeo', () => new THREE.PlaneGeometry(4.4, 4.4)),
    shadowMat
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.35, 0.04, 0.2);
  g.add(shadow);

  const trunk = new THREE.Mesh(
    cachedGeo('biome:sakura:trunk', () => new THREE.CylinderGeometry(0.22, 0.36, 3.6, 8)),
    barkMat
  );
  trunk.position.y = 1.8;
  trunk.rotation.z = 0.08;
  trunk.castShadow = true;
  g.add(trunk);

  const unitPuffGeo = cachedGeo('biome:sakura:puffUnit', () => new THREE.DodecahedronGeometry(1, 1));
  const puffs: Array<[number, number, number, number, boolean]> = [
    [0.2, 4.15, 0, 1.45, false],
    [-0.95, 3.7, 0.45, 1.12, true],
    [1.15, 3.8, -0.35, 1.18, false],
    [0.15, 3.6, -1.0, 1.05, true],
    [-0.3, 4.55, 0.35, 0.95, true],
  ];
  for (const [x, y, z, r, isBlush] of puffs) {
    const puff = new THREE.Mesh(unitPuffGeo, isBlush ? blushMat : pinkMat);
    puff.scale.set(1.15 * r, 0.82 * r, 1.1 * r);
    puff.position.set(x, y, z);
    puff.castShadow = true;
    g.add(puff);
  }

  return g;
}

export function createToriiGateMesh(shadowTexture: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const vermilionMat = cachedMat('biome:torii:red', () =>
    new THREE.MeshStandardMaterial({ color: 0xe64538, roughness: 0.46 })
  );
  const darkCapMat = cachedMat('biome:torii:cap', () =>
    new THREE.MeshStandardMaterial({ color: 0x232a35, roughness: 0.52 })
  );

  const shadowMat = cachedTexMat(shadowTexture, 'biome:torii:sh', () =>
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    })
  );
  const shadow = new THREE.Mesh(
    cachedGeo('biome:torii:shGeo', () => new THREE.PlaneGeometry(4.6, 2.2)),
    shadowMat
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  g.add(shadow);

  const pillarGeo = cachedGeo('biome:torii:pillar', () => new THREE.CylinderGeometry(0.18, 0.22, 4.2, 10));
  const baseGeo = cachedGeo('biome:torii:base', () => new THREE.CylinderGeometry(0.27, 0.3, 0.48, 10));
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(pillarGeo, vermilionMat);
    pillar.position.set(side * 1.45, 2.1, 0);
    pillar.castShadow = true;
    g.add(pillar);

    const base = new THREE.Mesh(baseGeo, darkCapMat);
    base.position.set(side * 1.45, 0.24, 0);
    g.add(base);
  }

  const lowerBeam = new THREE.Mesh(
    cachedGeo('biome:torii:lower', () => new THREE.BoxGeometry(3.9, 0.24, 0.24)),
    vermilionMat
  );
  lowerBeam.position.set(0, 3.35, 0);
  g.add(lowerBeam);

  const upperBeam = new THREE.Mesh(
    cachedGeo('biome:torii:upper', () => new THREE.BoxGeometry(4.5, 0.32, 0.34)),
    vermilionMat
  );
  upperBeam.position.set(0, 4.05, 0);
  g.add(upperBeam);

  const cap = new THREE.Mesh(
    cachedGeo('biome:torii:capGeo', () => new THREE.BoxGeometry(4.75, 0.16, 0.42)),
    darkCapMat
  );
  cap.position.set(0, 4.28, 0);
  g.add(cap);

  const tablet = new THREE.Mesh(
    cachedGeo('biome:torii:tablet', () => new THREE.BoxGeometry(0.38, 0.56, 0.18)),
    darkCapMat
  );
  tablet.position.set(0, 3.68, 0);
  g.add(tablet);

  return g;
}

export function createLanternPostMesh(): THREE.Group {
  const g = new THREE.Group();
  const postMat = cachedMat('biome:lantern:post', () =>
    new THREE.MeshStandardMaterial({ color: 0x5c363b, roughness: 0.78 })
  );
  const glowMat = cachedMat('biome:lantern:glow', () =>
    new THREE.MeshStandardMaterial({
      color: 0xffe4ec,
      emissive: new THREE.Color(0xff9bb8),
      emissiveIntensity: 0.85,
      roughness: 0.3,
    })
  );

  const post = new THREE.Mesh(
    cachedGeo('biome:lantern:postGeo', () => new THREE.CylinderGeometry(0.08, 0.1, 2.6, 8)),
    postMat
  );
  post.position.y = 1.3;
  g.add(post);

  const arm = new THREE.Mesh(
    cachedGeo('biome:lantern:armGeo', () => new THREE.BoxGeometry(0.62, 0.09, 0.09)),
    postMat
  );
  arm.position.set(0.25, 2.52, 0);
  g.add(arm);

  const lantern = new THREE.Mesh(
    cachedGeo('biome:lantern:orb', () => new THREE.SphereGeometry(0.28, 10, 10)),
    glowMat
  );
  lantern.scale.set(0.88, 1.25, 0.88);
  lantern.position.set(0.48, 2.15, 0);
  g.add(lantern);

  return g;
}

/**
 * Glacier Bridge Biome Landmarks:
 * 1) Faceted crystalline iceberg spire
 * 2) Snow-dusted Nordic pine tree
 * 3) Playful polar penguin spectator
 */
export function createIcebergMesh(): THREE.Group {
  const g = new THREE.Group();
  const iceMat = cachedMat('biome:ice:ice', () =>
    new THREE.MeshStandardMaterial({
      color: 0x9be2ff,
      roughness: 0.22,
      metalness: 0.15,
    })
  );
  const snowMat = cachedMat('biome:ice:snow', () =>
    new THREE.MeshStandardMaterial({
      color: 0xf4fbff,
      roughness: 0.72,
    })
  );

  const main = new THREE.Mesh(
    cachedGeo('biome:ice:main', () => new THREE.ConeGeometry(2.1, 4.6, 5)),
    iceMat
  );
  main.position.y = 2.2;
  main.castShadow = true;
  g.add(main);

  const cap = new THREE.Mesh(
    cachedGeo('biome:ice:cap', () => new THREE.ConeGeometry(1.15, 1.6, 5)),
    snowMat
  );
  cap.position.y = 3.72;
  g.add(cap);

  const side = new THREE.Mesh(
    cachedGeo('biome:ice:side', () => new THREE.ConeGeometry(1.25, 2.7, 5)),
    iceMat
  );
  side.position.set(1.35, 1.25, 0.45);
  side.rotation.z = -0.18;
  g.add(side);

  return g;
}

export function createSnowPineMesh(shadowTexture: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = cachedMat('biome:pine:trunk', () =>
    new THREE.MeshStandardMaterial({ color: 0x5c4638, roughness: 0.88 })
  );
  const pineMat = cachedMat('biome:pine:leaf', () =>
    new THREE.MeshStandardMaterial({ color: 0x2f7d6e, roughness: 0.78 })
  );
  const snowMat = cachedMat('biome:pine:snow', () =>
    new THREE.MeshStandardMaterial({ color: 0xf5fbff, roughness: 0.7 })
  );

  const shadowMat = cachedTexMat(shadowTexture, 'biome:pine:sh', () =>
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    })
  );
  const shadow = new THREE.Mesh(
    cachedGeo('biome:pine:shGeo', () => new THREE.PlaneGeometry(3.4, 3.4)),
    shadowMat
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  g.add(shadow);

  const trunk = new THREE.Mesh(
    cachedGeo('biome:pine:trunkGeo', () => new THREE.CylinderGeometry(0.18, 0.26, 1.6, 7)),
    trunkMat
  );
  trunk.position.y = 0.8;
  g.add(trunk);

  const unitConeGeo = cachedGeo('biome:pine:coneUnit', () => new THREE.ConeGeometry(1, 1, 7));
  const tiers: Array<[number, number, number]> = [
    [1.45, 1.7, 1.85],
    [1.15, 1.55, 2.85],
    [0.82, 1.35, 3.75],
  ];
  for (const [r, h, y] of tiers) {
    const cone = new THREE.Mesh(unitConeGeo, pineMat);
    cone.scale.set(r, h, r);
    cone.position.y = y;
    cone.castShadow = true;
    g.add(cone);

    const snowTip = new THREE.Mesh(unitConeGeo, snowMat);
    snowTip.scale.set(r * 0.65, h * 0.52, r * 0.65);
    snowTip.position.y = y + h * 0.28;
    g.add(snowTip);
  }

  return g;
}

export function createPenguinPropMesh(): THREE.Group {
  const g = new THREE.Group();
  const navyMat = cachedMat('biome:peng:navy', () =>
    new THREE.MeshStandardMaterial({ color: 0x243447, roughness: 0.55 })
  );
  const bellyMat = cachedMat('biome:peng:belly', () =>
    new THREE.MeshStandardMaterial({ color: 0xfafdff, roughness: 0.68 })
  );
  const beakMat = cachedMat('biome:peng:beak', () =>
    new THREE.MeshStandardMaterial({ color: 0xf59e24, roughness: 0.4 })
  );

  const body = new THREE.Mesh(
    cachedGeo('biome:peng:body', () => new THREE.SphereGeometry(0.45, 10, 10)),
    navyMat
  );
  body.scale.set(0.95, 1.38, 0.9);
  body.position.y = 0.68;
  g.add(body);

  const belly = new THREE.Mesh(
    cachedGeo('biome:peng:bellyGeo', () => new THREE.SphereGeometry(0.36, 10, 8)),
    bellyMat
  );
  belly.scale.set(0.85, 1.18, 0.6);
  belly.position.set(0, 0.62, 0.24);
  g.add(belly);

  const head = new THREE.Mesh(
    cachedGeo('biome:peng:head', () => new THREE.SphereGeometry(0.32, 10, 8)),
    navyMat
  );
  head.position.set(0, 1.28, 0.02);
  g.add(head);

  const beak = new THREE.Mesh(
    cachedGeo('biome:peng:beakGeo', () => new THREE.ConeGeometry(0.08, 0.24, 6)),
    beakMat
  );
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 1.26, 0.36);
  g.add(beak);

  const wingGeo = cachedGeo('biome:peng:wing', () => new THREE.BoxGeometry(0.1, 0.48, 0.22));
  const footGeo = cachedGeo('biome:peng:foot', () => new THREE.BoxGeometry(0.18, 0.08, 0.28));
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, navyMat);
    wing.position.set(side * 0.44, 0.72, 0);
    wing.rotation.z = side * -0.25;
    g.add(wing);

    const foot = new THREE.Mesh(footGeo, beakMat);
    foot.position.set(side * 0.16, 0.06, 0.1);
    g.add(foot);
  }

  return g;
}
