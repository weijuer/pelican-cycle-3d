import * as THREE from 'three';
import type { BikeSkillKind, BikeTypeId } from '../game/bikes';
import type { PelicanAccessoryId, PelicanHatId } from '../game/types';
import { cachedGeo, cachedMat, cachedTexMat, getSharedBeachBallTexture } from './assetCache';

export interface PelicanRiderRig {
  root: THREE.Group;
  tiltGroup: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  steerGroup: THREE.Group;
  crankGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  neckGroup: THREE.Group;
  scarfTail: THREE.Group;
  capeMesh: THREE.Mesh;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  shadowDisc: THREE.Mesh;
  bikeMaterials: THREE.MeshStandardMaterial[];
  setBikeColor: (hex: string) => void;
  setBikeType: (bikeType: BikeTypeId) => void;
  setSkillVisual: (skill: BikeSkillKind, active: boolean, clock: number) => void;
  setHitFlash: (flashing: boolean) => void;
  setGoldenMode: (active: boolean) => void;
  setHat: (hat: PelicanHatId) => void;
  setAccessory: (accessory: PelicanAccessoryId) => void;
}

/**
 * High-craft composite procedural 3D Hero: Detailed White Pelican pedaling a coastal cruiser bicycle!
 * Includes layered feather plumage, fluttering coastal bandana scarf, 5-feather fanned tail,
 * multi-feather wings gripping the handlebars, sculpted beak with hooked tip & throat pouch,
 * glossy eyes with catchlights, 3-toed webbed feet, spinning crankset, and woven front basket.
 */
export function createPelicanRider(
  bikeHex: string,
  shadowTexture: THREE.Texture
): PelicanRiderRig {
  const root = new THREE.Group();

  // Contact shadow grounded directly on deck surface
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 2.35),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  const tiltGroup = new THREE.Group();
  root.add(tiltGroup);

  // Materials with deliberate roughness/metalness contrast
  const bikeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bikeHex),
    roughness: 0.28,
    metalness: 0.38,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xeaf1f8,
    roughness: 0.16,
    metalness: 0.88,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x252d37,
    roughness: 0.86,
    metalness: 0.05,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x6b4426,
    roughness: 0.72,
    metalness: 0.04,
  });
  const basketMat = new THREE.MeshStandardMaterial({
    color: 0xd4a46a,
    roughness: 0.88,
    metalness: 0.02,
  });
  const reflectorMat = new THREE.MeshStandardMaterial({
    color: 0xff3b30,
    emissive: new THREE.Color(0x99110a),
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.1,
  });
  const featherWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xfefdf8,
    roughness: 0.72,
    metalness: 0.02,
  });
  const featherCreamMat = new THREE.MeshStandardMaterial({
    color: 0xf6eedf,
    roughness: 0.78,
    metalness: 0.02,
  });
  const wingGreyMat = new THREE.MeshStandardMaterial({
    color: 0x9aa6b5,
    roughness: 0.74,
    metalness: 0.02,
  });
  const wingTipMat = new THREE.MeshStandardMaterial({
    color: 0x3b4757,
    roughness: 0.7,
    metalness: 0.04,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: 0xf05d4e,
    roughness: 0.8,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const scarfStripeMat = new THREE.MeshStandardMaterial({
    color: 0xfff8eb,
    roughness: 0.8,
    metalness: 0.0,
  });
  const beakOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xf8942a,
    roughness: 0.36,
    metalness: 0.06,
  });
  const beakTipMat = new THREE.MeshStandardMaterial({
    color: 0xe36222,
    roughness: 0.32,
    metalness: 0.08,
  });
  const pouchAmberMat = new THREE.MeshStandardMaterial({
    color: 0xf7b948,
    roughness: 0.52,
    metalness: 0.02,
  });
  const legOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xea7c2c,
    roughness: 0.58,
    metalness: 0.02,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x141b24,
    roughness: 0.1,
    metalness: 0.15,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // Helper to create spoked bicycle wheel (radius 0.40) with whitewall accent rim
  const makeWheel = () => {
    const wheel = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.058, 10, 22), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    wheel.add(tire);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.024, 8, 20), chromeMat);
    rim.rotation.y = Math.PI / 2;
    wheel.add(rim);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.15, 10), chromeMat);
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);

    const spokeGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.66, 6);
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(spokeGeo, chromeMat);
      sp.rotation.x = (i * Math.PI) / 6;
      wheel.add(sp);
    }
    return wheel;
  };

  // Rear wheel at z = +0.58
  const rearWheel = makeWheel();
  rearWheel.position.set(0, 0.4, 0.58);
  tiltGroup.add(rearWheel);

  // Rear cruiser frame stays, fenders & tail reflector
  const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.72, 10), bikeMat);
  seatTube.position.set(0, 0.76, 0.15);
  seatTube.rotation.x = 0.24;
  seatTube.castShadow = true;
  tiltGroup.add(seatTube);

  const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.78, 10), bikeMat);
  downTube.position.set(0, 0.66, -0.2);
  downTube.rotation.x = -0.82;
  downTube.castShadow = true;
  tiltGroup.add(downTube);

  const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.66, 10), bikeMat);
  topTube.position.set(0, 0.96, -0.15);
  topTube.rotation.x = Math.PI / 2 + 0.12;
  tiltGroup.add(topTube);

  for (const side of [-1, 1]) {
    const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 8), bikeMat);
    stay.position.set(side * 0.075, 0.66, 0.39);
    stay.rotation.x = -0.72;
    tiltGroup.add(stay);

    const chainStay = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.52, 8), bikeMat);
    chainStay.position.set(side * 0.075, 0.42, 0.33);
    chainStay.rotation.x = Math.PI / 2;
    tiltGroup.add(chainStay);
  }

  const rearFender = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.044, 8, 16, Math.PI * 0.78),
    bikeMat
  );
  rearFender.rotation.y = Math.PI / 2;
  rearFender.rotation.z = -0.25;
  rearFender.position.set(0, 0.4, 0.58);
  tiltGroup.add(rearFender);

  // Cute rear red reflector lamp on fender
  const tailLight = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.05, 8), reflectorMat);
  tailLight.rotation.x = Math.PI / 2;
  tailLight.position.set(0, 0.66, 0.99);
  tiltGroup.add(tailLight);

  // Spinning crankset + chainring + pedal arms
  const crankGroup = new THREE.Group();
  crankGroup.position.set(0, 0.44, 0.06);
  tiltGroup.add(crankGroup);

  const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.025, 14), chromeMat);
  chainring.rotation.z = Math.PI / 2;
  chainring.position.x = 0.095;
  crankGroup.add(chainring);

  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.035), chromeMat);
    arm.position.set(side * 0.14, side * 0.07, 0);
    crankGroup.add(arm);

    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.07), tireMat);
    pedal.position.set(side * 0.21, side * 0.14, 0);
    crankGroup.add(pedal);
  }

  // Saddle with warm tan leather cruiser seat & springs
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.085, 0.36), leatherMat);
  saddle.position.set(0, 1.12, 0.25);
  tiltGroup.add(saddle);

  // Front steerable fork + front wheel + handlebars + woven coastal basket + bell
  const steerGroup = new THREE.Group();
  steerGroup.position.set(0, 0.96, -0.45);
  tiltGroup.add(steerGroup);

  const headTube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.32, 10), bikeMat);
  headTube.rotation.x = 0.25;
  steerGroup.add(headTube);

  for (const side of [-1, 1]) {
    const forkBlade = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.58, 8), bikeMat);
    forkBlade.position.set(side * 0.07, -0.28, -0.07);
    forkBlade.rotation.x = 0.24;
    steerGroup.add(forkBlade);
  }

  const frontWheel = makeWheel();
  frontWheel.position.set(0, -0.56, -0.15);
  steerGroup.add(frontWheel);

  const frontFender = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.04, 8, 14, Math.PI * 0.55),
    bikeMat
  );
  frontFender.rotation.y = Math.PI / 2;
  frontFender.rotation.z = 0.35;
  frontFender.position.set(0, -0.56, -0.15);
  steerGroup.add(frontFender);

  // Woven front handlebar rattan basket
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.24, 10), basketMat);
  basket.position.set(0, 0.14, -0.2);
  basket.castShadow = true;
  steerGroup.add(basket);

  const basketRim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 6, 14), leatherMat);
  basketRim.rotation.x = Math.PI / 2;
  basketRim.position.set(0, 0.26, -0.2);
  steerGroup.add(basketRim);

  // Handlebars sweeping wide for pelican wings
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.32, 8), chromeMat);
  stem.position.set(0, 0.22, 0.04);
  steerGroup.add(stem);

  const barCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.56, 0.35, 0.26),
    new THREE.Vector3(-0.34, 0.37, 0.05),
    new THREE.Vector3(0, 0.35, 0.03),
    new THREE.Vector3(0.34, 0.37, 0.05),
    new THREE.Vector3(0.56, 0.35, 0.26),
  ]);
  const handleBar = new THREE.Mesh(new THREE.TubeGeometry(barCurve, 18, 0.025, 8, false), chromeMat);
  steerGroup.add(handleBar);

  // Tiny chrome bicycle bell on right handlebar
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), chromeMat);
  bell.position.set(0.29, 0.42, 0.07);
  steerGroup.add(bell);

  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.17, 8), leatherMat);
    grip.position.set(side * 0.54, 0.35, 0.24);
    grip.rotation.x = Math.PI / 2;
    grip.rotation.z = side * 0.4;
    steerGroup.add(grip);
  }

  // ---- DETAILED WHITE PELICAN RIDER ----
  // Primary plump body + soft cream chest plumage + sculpted back mantle
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.43, 20, 18), featherWhiteMat);
  body.scale.set(0.95, 0.92, 1.14);
  body.position.set(0, 1.44, 0.21);
  body.castShadow = true;
  tiltGroup.add(body);

  const breastPlumage = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 14), featherCreamMat);
  breastPlumage.scale.set(0.92, 0.88, 0.95);
  breastPlumage.position.set(0, 1.4, -0.02);
  tiltGroup.add(breastPlumage);

  // Sculpted dorsal back feather saddle (gives rich silhouette from chase camera!)
  const backMantle = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), featherWhiteMat);
  backMantle.scale.set(0.86, 0.52, 1.05);
  backMantle.position.set(0, 1.66, 0.26);
  tiltGroup.add(backMantle);

  // 5-feather fanned tail plumage with cute charcoal tips!
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 1.38, 0.64);
  tiltGroup.add(tailGroup);
  for (let i = -2; i <= 2; i++) {
    const fanFeather = new THREE.Mesh(
      new THREE.ConeGeometry(0.078, 0.34 - Math.abs(i) * 0.03, 7),
      i === 0 ? featherWhiteMat : featherCreamMat
    );
    fanFeather.scale.set(1, 1, 0.42);
    fanFeather.position.set(i * 0.075, 0.02 - Math.abs(i) * 0.015, 0.1 - Math.abs(i) * 0.025);
    fanFeather.rotation.x = 1.15;
    fanFeather.rotation.z = -i * 0.22;
    tailGroup.add(fanFeather);

    if (Math.abs(i) === 2) {
      const tipDot = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), wingTipMat);
      tipDot.position.set(i * 0.11, 0.06, 0.2);
      tailGroup.add(tipDot);
    }
  }

  // Cheerful coral-red & white coastal cycling bandana scarf around lower neck!
  const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.048, 8, 16), scarfMat);
  scarfCollar.rotation.x = Math.PI / 2 + 0.18;
  scarfCollar.position.set(0, 1.72, -0.03);
  tiltGroup.add(scarfCollar);

  const scarfStripe = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.018, 6, 16), scarfStripeMat);
  scarfStripe.rotation.x = Math.PI / 2 + 0.18;
  scarfStripe.position.set(0, 1.73, -0.025);
  tiltGroup.add(scarfStripe);

  // Animated fluttering scarf tails trailing behind in the sea breeze!
  const scarfTail = new THREE.Group();
  scarfTail.position.set(0, 1.7, 0.14);
  tiltGroup.add(scarfTail);

  const ribbonA = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.38), scarfMat);
  ribbonA.position.set(-0.04, 0.02, 0.2);
  ribbonA.rotation.y = -0.14;
  scarfTail.add(ribbonA);

  const ribbonB = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.022, 0.31), scarfStripeMat);
  ribbonB.position.set(0.06, -0.01, 0.17);
  ribbonB.rotation.y = 0.22;
  scarfTail.add(ribbonB);

  // Multi-layered feathered wings (white shoulder + grey coverts + 3 charcoal primary flight feathers!)
  const makeDetailedWing = (side: number) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(side * 0.34, 1.44, 0.04);

    // Shoulder covert (white)
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), featherWhiteMat);
    shoulder.scale.set(1.15, 0.52, 0.92);
    shoulder.position.set(side * 0.04, 0.03, 0.02);
    wGroup.add(shoulder);

    // Mid wing covert (soft gull grey)
    const midWing = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), wingGreyMat);
    midWing.scale.set(1.45, 0.36, 0.85);
    midWing.position.set(side * 0.12, -0.03, -0.09);
    midWing.rotation.y = side * 0.65;
    midWing.rotation.z = -side * 0.24;
    midWing.castShadow = true;
    wGroup.add(midWing);

    // 3 sculpted charcoal primary flight feathers fanned neatly toward the grip
    for (let f = 0; f < 3; f++) {
      const feather = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 6), wingTipMat);
      feather.scale.set(1, 1, 0.38);
      feather.position.set(side * (0.2 + f * 0.025), -0.09 - f * 0.018, -0.17 - f * 0.04);
      feather.rotation.z = side * (1.28 + f * 0.14);
      feather.rotation.y = side * 0.5;
      wGroup.add(feather);
    }

    return wGroup;
  };

  const leftWing = makeDetailedWing(-1);
  const rightWing = makeDetailedWing(1);
  tiltGroup.add(leftWing);
  tiltGroup.add(rightWing);

  // ---- DETAILED NECK, HEAD, EXPRESSIVE EYES & SIGNATURE PELICAN BEAK/POUCH ----
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 1.66, -0.05);
  tiltGroup.add(neckGroup);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.24, -0.08),
    new THREE.Vector3(0, 0.5, -0.19),
    new THREE.Vector3(0, 0.63, -0.27),
  ]);
  const neckMesh = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 14, 0.115, 12, false), featherWhiteMat);
  neckMesh.castShadow = true;
  neckGroup.add(neckMesh);

  // Soft back-of-neck feather ridge
  const napeRidge = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), featherCreamMat);
  napeRidge.scale.set(0.65, 1.85, 0.65);
  napeRidge.position.set(0, 0.34, -0.08);
  neckGroup.add(napeRidge);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 14), featherWhiteMat);
  head.scale.set(0.96, 1.0, 1.08);
  head.position.set(0, 0.67, -0.28);
  head.castShadow = true;
  neckGroup.add(head);

  // Layered 3-feather sweeping head crest tuft!
  for (let c = 0; c < 3; c++) {
    const crest = new THREE.Mesh(
      new THREE.ConeGeometry(0.045 - c * 0.008, 0.17 - c * 0.025, 7),
      c === 0 ? featherWhiteMat : featherCreamMat
    );
    crest.position.set(0, 0.82 - c * 0.035, -0.19 + c * 0.045);
    crest.rotation.x = 0.72 + c * 0.22;
    neckGroup.add(crest);
  }

  // Soft cheek tufts + expressive glossy eyes with white specular catchlights
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), featherCreamMat);
    cheek.scale.set(0.75, 0.75, 1.1);
    cheek.position.set(side * 0.13, 0.62, -0.29);
    neckGroup.add(cheek);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), eyeMat);
    eye.position.set(side * 0.145, 0.7, -0.355);
    neckGroup.add(eye);

    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), catchlightMat);
    catchlight.position.set(side * 0.168, 0.718, -0.378);
    neckGroup.add(catchlight);
  }

  // Sculpted upper mandible + culmen ridge + delicate hooked orange nail tip
  const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.66, 12), beakOrangeMat);
  upperBeak.rotation.x = -Math.PI / 2 - 0.06;
  upperBeak.position.set(0, 0.66, -0.68);
  upperBeak.scale.set(1.06, 1, 0.58);
  neckGroup.add(upperBeak);

  const beakHook = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.12, 8), beakTipMat);
  beakHook.rotation.x = Math.PI * 0.78;
  beakHook.position.set(0, 0.61, -0.98);
  neckGroup.add(beakHook);

  // Signature expandable golden-amber throat pouch underneath beak
  const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), pouchAmberMat);
  pouch.scale.set(0.95, 0.92, 2.35);
  pouch.position.set(0, 0.55, -0.62);
  neckGroup.add(pouch);

  // ---- ARTICULATED LEGS & 3-TOED WEBBED ORANGE PELICAN FEET ----
  const makeLeg = (side: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.21, 1.07, 0.12);

    // Feathered upper thigh puff
    const thigh = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), featherWhiteMat);
    thigh.scale.set(0.85, 1.15, 0.95);
    thigh.position.set(0, -0.02, 0.02);
    legGroup.add(thigh);

    // Slender orange tarsus/shin + knee joint
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), legOrangeMat);
    knee.position.set(0, -0.15, -0.01);
    legGroup.add(knee);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.44, 8), legOrangeMat);
    shin.position.set(0, -0.35, -0.02);
    legGroup.add(shin);

    // 3-toed webbed orange pelican foot resting cleanly on the pedal!
    const webFoot = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 5), legOrangeMat);
    webFoot.scale.set(1.15, 1.0, 0.22);
    webFoot.rotation.x = Math.PI / 2;
    webFoot.position.set(0, -0.56, -0.07);
    legGroup.add(webFoot);

    return legGroup;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  tiltGroup.add(leftLeg);
  tiltGroup.add(rightLeg);

  // ---- UNLOCKABLE 3D PELICAN HATS (7 achievement + 2 daily limited designs!) ----
  const hatGroups: Record<Exclude<PelicanHatId, 'none'>, THREE.Group> = {
    bucket: new THREE.Group(),
    straw: new THREE.Group(),
    captain: new THREE.Group(),
    aviator: new THREE.Group(),
    pirate: new THREE.Group(),
    crown: new THREE.Group(),
    poseidon: new THREE.Group(),
    sunset_visor: new THREE.Group(),
    coral_crown: new THREE.Group(),
  };

  // 1. Bucket Hat (Lv1)
  {
    const g = hatGroups.bucket;
    g.position.set(0, 0.81, -0.27);
    g.rotation.x = 0.08;
    const hatTanMat = new THREE.MeshStandardMaterial({ color: 0xe6b56e, roughness: 0.78 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x3b4e63, roughness: 0.65 });
    const crownMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.17, 14), hatTanMat);
    crownMesh.position.y = 0.09;
    crownMesh.castShadow = true;
    g.add(crownMesh);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.194, 0.198, 0.045, 14), bandMat);
    band.position.y = 0.03;
    g.add(band);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.285, 0.075, 16), hatTanMat);
    brim.position.y = -0.015;
    brim.castShadow = true;
    g.add(brim);
    g.visible = false;
    neckGroup.add(g);
  }

  // 2. Straw Coastal Sunhat with Coral Ribbon (Lv1)
  {
    const g = hatGroups.straw;
    g.position.set(0, 0.81, -0.27);
    const strawMat = new THREE.MeshStandardMaterial({ color: 0xf4d58d, roughness: 0.86 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xf05d4e, roughness: 0.6 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.37, 0.035, 18), strawMat);
    brim.castShadow = true;
    g.add(brim);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), strawMat);
    dome.position.y = 0.01;
    g.add(dome);
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.182, 0.025, 8, 16), ribbonMat);
    ribbon.rotation.x = Math.PI / 2;
    ribbon.position.y = 0.03;
    g.add(ribbon);
    g.visible = false;
    neckGroup.add(g);
  }

  // 3. Coastal Captain Cap (Lv2)
  {
    const g = hatGroups.captain;
    g.position.set(0, 0.81, -0.27);
    const capWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    const navyMat = new THREE.MeshStandardMaterial({ color: 0x1e3554, roughness: 0.4 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf6c43c, roughness: 0.28, metalness: 0.65 });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.12, 14), capWhiteMat);
    top.position.y = 0.09;
    top.castShadow = true;
    g.add(top);
    const baseBand = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.06, 14), navyMat);
    baseBand.position.y = 0.02;
    g.add(baseBand);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.18), navyMat);
    visor.position.set(0, 0.01, -0.17);
    visor.rotation.x = 0.18;
    g.add(visor);
    const badge = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), goldMat);
    badge.position.set(0, 0.075, -0.185);
    g.add(badge);
    g.visible = false;
    neckGroup.add(g);
  }

  // 4. Vintage Leather Aviator Helmet with Brass Trim (Lv3)
  {
    const g = hatGroups.aviator;
    g.position.set(0, 0.72, -0.28);
    const aviatorLeather = new THREE.MeshStandardMaterial({ color: 0x7a4826, roughness: 0.62 });
    const fleeceMat = new THREE.MeshStandardMaterial({ color: 0xf7ecd8, roughness: 0.88 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.28, metalness: 0.78 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.205, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), aviatorLeather);
    dome.castShadow = true;
    g.add(dome);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.026, 8, 16), fleeceMat);
    trim.rotation.x = Math.PI / 2 + 0.12;
    trim.position.y = 0.01;
    g.add(trim);
    for (const side of [-1, 1]) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.17, 0.11), aviatorLeather);
      flap.position.set(side * 0.195, -0.07, 0.02);
      flap.rotation.z = side * 0.18;
      g.add(flap);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.03, 10), brassMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(side * 0.078, 0.11, -0.165);
      g.add(lens);
    }
    g.visible = false;
    neckGroup.add(g);
  }

  // 5. Corsair Pirate Tricorn with Gold Trim & Crimson Plume (Lv3)
  {
    const g = hatGroups.pirate;
    g.position.set(0, 0.81, -0.27);
    const pirateMat = new THREE.MeshStandardMaterial({ color: 0x242c38, roughness: 0.64 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf6c43c, roughness: 0.28, metalness: 0.7 });
    const plumeMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.52 });
    const crownMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.16, 12), pirateMat);
    crownMesh.position.y = 0.08;
    crownMesh.castShadow = true;
    g.add(crownMesh);
    const tricornBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 0.06, 3), pirateMat);
    tricornBrim.position.y = 0.03;
    tricornBrim.rotation.y = Math.PI;
    tricornBrim.castShadow = true;
    g.add(tricornBrim);
    const skullGold = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), goldMat);
    skullGold.position.set(0, 0.095, -0.19);
    g.add(skullGold);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.34, 7), plumeMat);
    plume.position.set(0.16, 0.22, 0.08);
    plume.rotation.z = -0.58;
    plume.rotation.x = 0.35;
    g.add(plume);
    g.visible = false;
    neckGroup.add(g);
  }

  // 6. Golden Crown (Lv4)
  {
    const g = hatGroups.crown;
    g.position.set(0, 0.82, -0.27);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffcf33,
      emissive: new THREE.Color(0x9a6500),
      emissiveIntensity: 0.22,
      roughness: 0.22,
      metalness: 0.72,
    });
    const gemMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.2, metalness: 0.2 });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.12, 12), goldMat);
    ring.position.y = 0.05;
    ring.castShadow = true;
    g.add(ring);
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 5), goldMat);
      spike.position.set(Math.sin(a) * 0.145, 0.15, Math.cos(a) * 0.145);
      g.add(spike);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), gemMat);
      gem.position.set(Math.sin(a) * 0.165, 0.06, Math.cos(a) * 0.165);
      g.add(gem);
    }
    g.visible = false;
    neckGroup.add(g);
  }

  // 7. Poseidon Sea-King Trident Crown (Lv4 Legend)
  {
    const g = hatGroups.poseidon;
    g.position.set(0, 0.82, -0.27);
    const aquaGoldMat = new THREE.MeshStandardMaterial({
      color: 0xffd75e,
      emissive: new THREE.Color(0x0c7489),
      emissiveIntensity: 0.28,
      roughness: 0.18,
      metalness: 0.82,
    });
    const seaGemMat = new THREE.MeshStandardMaterial({
      color: 0x22f0ff,
      emissive: new THREE.Color(0x0891b2),
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.2,
    });
    const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 8, 18), aquaGoldMat);
    circlet.rotation.x = Math.PI / 2;
    circlet.position.y = 0.02;
    g.add(circlet);
    // Center tall trident prong + twin outer sea-crest fins
    const centerProng = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.28, 6), aquaGoldMat);
    centerProng.position.set(0, 0.18, -0.15);
    g.add(centerProng);
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), seaGemMat);
    pearl.position.set(0, 0.07, -0.185);
    g.add(pearl);
    for (const side of [-1, 1]) {
      const sideProng = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.21, 6), aquaGoldMat);
      sideProng.position.set(side * 0.13, 0.14, -0.11);
      sideProng.rotation.z = -side * 0.34;
      g.add(sideProng);
      const waveFin = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.14, 0.2), seaGemMat);
      waveFin.position.set(side * 0.19, 0.09, 0.02);
      waveFin.rotation.z = -side * 0.26;
      g.add(waveFin);
    }
    g.visible = false;
    neckGroup.add(g);
  }

  // 8. Sunset Sport Visor (Daily Quest Limited)
  {
    const g = hatGroups.sunset_visor;
    g.position.set(0, 0.82, -0.27);
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xff6b57,
      roughness: 0.35,
      metalness: 0.15,
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0xffb703,
      emissive: new THREE.Color(0xf46b55),
      emissiveIntensity: 0.32,
      roughness: 0.12,
      metalness: 0.35,
      transparent: true,
      opacity: 0.88,
    });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.036, 8, 18), bandMat);
    band.rotation.x = Math.PI / 2;
    g.add(band);
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.27, 0.025, 16, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
      visorMat
    );
    brim.position.set(0, -0.015, -0.08);
    brim.rotation.x = 0.22;
    g.add(brim);
    g.visible = false;
    neckGroup.add(g);
  }

  // 9. Coral Reef Neon Crown (Daily All-Clear Limited)
  {
    const g = hatGroups.coral_crown;
    g.position.set(0, 0.83, -0.27);
    const coralMat = new THREE.MeshStandardMaterial({
      color: 0xff5e7e,
      emissive: new THREE.Color(0xe11d48),
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.45,
    });
    const pearlMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e7,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.4,
      roughness: 0.12,
      metalness: 0.25,
    });
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 8, 18), coralMat);
    baseRing.rotation.x = Math.PI / 2;
    g.add(baseRing);
    for (let i = 0; i < 5; i++) {
      const a = -0.9 + (i / 4) * 1.8;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.18 + (i === 2 ? 0.08 : 0), 6), coralMat);
      spire.position.set(Math.sin(a) * 0.17, 0.12 + (i === 2 ? 0.03 : 0), -Math.cos(a) * 0.17);
      g.add(spire);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), pearlMat);
      gem.position.set(Math.sin(a) * 0.175, 0.22 + (i === 2 ? 0.06 : 0), -Math.cos(a) * 0.175);
      g.add(gem);
    }
    g.visible = false;
    neckGroup.add(g);
  }

  // ---- UNLOCKABLE COMBINABLE 3D PELICAN ACCESSORIES (5 achievement + 2 daily limited!) ----
  const accessoryGroups: Record<Exclude<PelicanAccessoryId, 'none'>, THREE.Group> = {
    sunglasses: new THREE.Group(),
    goggles: new THREE.Group(),
    lei: new THREE.Group(),
    cape: new THREE.Group(),
    star_wings: new THREE.Group(),
    tropical_scarf: new THREE.Group(),
    neon_cape: new THREE.Group(),
  };

  // 1. Coastal Sunglasses (Lv2)
  {
    const g = accessoryGroups.sunglasses;
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x161f2c, roughness: 0.22, metalness: 0.45 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: new THREE.Color(0x0369a1),
      emissiveIntensity: 0.25,
      roughness: 0.1,
      metalness: 0.65,
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.025), frameMat);
    bridge.position.set(0, 0.71, -0.44);
    g.add(bridge);
    for (const side of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.072, 0.026), lensMat);
      lens.position.set(side * 0.105, 0.705, -0.435);
      lens.rotation.y = side * 0.32;
      g.add(lens);
      const temple = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.22), frameMat);
      temple.position.set(side * 0.175, 0.705, -0.32);
      g.add(temple);
    }
    g.visible = false;
    neckGroup.add(g);
  }

  // 2. Storm Wind Goggles (Lv2)
  {
    const g = accessoryGroups.goggles;
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x2a3542, roughness: 0.75 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.62 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x7ef2ff,
      emissive: new THREE.Color(0x0891b2),
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.4,
    });
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 6, 16), strapMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.set(0, 0.705, -0.28);
    g.add(strap);
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.048, 12), rimMat);
      cup.rotation.x = Math.PI / 2;
      cup.rotation.z = side * 0.25;
      cup.position.set(side * 0.105, 0.708, -0.43);
      g.add(cup);
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.052, 12), glassMat);
      glass.rotation.x = Math.PI / 2;
      glass.rotation.z = side * 0.25;
      glass.position.set(side * 0.105, 0.708, -0.435);
      g.add(glass);
    }
    g.visible = false;
    neckGroup.add(g);
  }

  // 3. Tropical Hawaiian Flower Lei (Lv3)
  {
    const g = accessoryGroups.lei;
    const flowerColors = [0xff6b8b, 0xffd15c, 0x38d9a9, 0xff9248, 0xc084fc];
    const petalGeo = new THREE.SphereGeometry(0.052, 8, 6);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const mat = new THREE.MeshStandardMaterial({
        color: flowerColors[i % flowerColors.length],
        roughness: 0.55,
      });
      const flower = new THREE.Mesh(petalGeo, mat);
      flower.scale.set(1.2, 0.72, 1.2);
      flower.position.set(Math.sin(a) * 0.22, 1.72 + Math.cos(a) * 0.03, -0.02 + Math.cos(a) * 0.22);
      g.add(flower);
    }
    g.visible = false;
    tiltGroup.add(g);
  }

  // 4. Heroic Crimson Cycling Cape (Lv3, dynamically flutters with speed & crosswind!)
  let capeMesh!: THREE.Mesh;
  {
    const g = accessoryGroups.cape;
    g.position.set(0, 1.66, 0.28);
    const capeMat = new THREE.MeshStandardMaterial({
      color: 0xe63946,
      emissive: new THREE.Color(0x6b121c),
      emissiveIntensity: 0.18,
      roughness: 0.58,
      side: THREE.DoubleSide,
    });
    const claspMat = new THREE.MeshStandardMaterial({ color: 0xffd15c, roughness: 0.25, metalness: 0.72 });
    const capeGeo = new THREE.BoxGeometry(0.58, 0.032, 0.92);
    capeGeo.translate(0, 0, 0.46);
    capeMesh = new THREE.Mesh(capeGeo, capeMat);
    capeMesh.rotation.x = -0.32;
    capeMesh.castShadow = true;
    g.add(capeMesh);
    for (const side of [-1, 1]) {
      const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), claspMat);
      clasp.position.set(side * 0.24, 0.02, 0.02);
      g.add(clasp);
    }
    g.visible = false;
    tiltGroup.add(g);
  }

  // 5. Luminous Starlight Halo Wings (Lv4 Legend)
  {
    const g = accessoryGroups.star_wings;
    g.position.set(0, 1.62, 0.44);
    const starMat = new THREE.MeshStandardMaterial({
      color: 0x7ef2ff,
      emissive: new THREE.Color(0x22d3ee),
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.25,
      transparent: true,
      opacity: 0.88,
    });
    const goldHaloMat = new THREE.MeshStandardMaterial({
      color: 0xffe478,
      emissive: new THREE.Color(0xd97706),
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.6,
    });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.024, 8, 20), goldHaloMat);
    halo.position.set(0, 0.28, 0.06);
    g.add(halo);
    for (const side of [-1, 1]) {
      for (let f = 0; f < 3; f++) {
        const feather = new THREE.Mesh(new THREE.ConeGeometry(0.08 - f * 0.012, 0.56 - f * 0.1, 6), starMat);
        feather.scale.set(1, 1, 0.35);
        feather.position.set(side * (0.34 + f * 0.14), 0.14 - f * 0.12, 0.08 + f * 0.04);
        feather.rotation.z = -side * (1.02 + f * 0.22);
        feather.rotation.y = side * 0.28;
        g.add(feather);
      }
    }
    g.visible = false;
    tiltGroup.add(g);
  }

  // 6. Tropical Aloha Surf Scarf (Daily Quest Limited)
  {
    const g = accessoryGroups.tropical_scarf;
    g.position.set(0, 1.56, 0.1);
    const turquoiseMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: new THREE.Color(0x0891b2),
      emissiveIntensity: 0.22,
      roughness: 0.4,
    });
    const coralTrimMat = new THREE.MeshStandardMaterial({
      color: 0xff6b57,
      roughness: 0.35,
    });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.048, 8, 18), turquoiseMat);
    collar.rotation.x = Math.PI / 2 + 0.18;
    collar.position.set(0, 0.12, -0.18);
    g.add(collar);
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.56), side < 0 ? turquoiseMat : coralTrimMat);
      tail.position.set(side * 0.14, 0.04, 0.22);
      tail.rotation.x = -0.16;
      tail.rotation.y = side * 0.2;
      g.add(tail);
    }
    g.visible = false;
    tiltGroup.add(g);
  }

  // 7. Aurora Surf Neon Cape (Daily Quest Limited)
  {
    const g = accessoryGroups.neon_cape;
    g.position.set(0, 1.62, 0.32);
    const auroraMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: new THREE.Color(0x6366f1),
      emissiveIntensity: 0.45,
      roughness: 0.24,
      metalness: 0.3,
      side: THREE.DoubleSide,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: new THREE.Color(0xec4899),
      emissiveIntensity: 0.35,
      roughness: 0.25,
    });
    const mantle = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.03, 0.78), auroraMat);
    mantle.position.set(0, -0.04, 0.34);
    mantle.rotation.x = -0.3;
    g.add(mantle);
    const hem = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.035, 0.1), trimMat);
    hem.position.set(0, -0.16, 0.72);
    hem.rotation.x = -0.3;
    g.add(hem);
    g.visible = false;
    tiltGroup.add(g);
  }

  // ---- 3D BIKE TYPE ATTACHMENTS & ACTIVE SKILL VFX ----
  // 1) Nitro Racer: Twin rear turbine canisters + racing nose fairing + active jet flames
  const nitroKit = new THREE.Group();
  const canisterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.24,
    metalness: 0.65,
  });
  const nozzleMat = new THREE.MeshStandardMaterial({
    color: 0x263140,
    roughness: 0.35,
    metalness: 0.72,
  });
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0x38d9ff,
    transparent: true,
    opacity: 0.9,
  });
  const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff3a8 });
  const nitroFlames: THREE.Group[] = [];

  for (const side of [-1, 1]) {
    const pod = new THREE.Group();
    pod.position.set(side * 0.22, 0.72, 0.62);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.56, 10), canisterMat);
    tube.rotation.x = Math.PI / 2;
    pod.add(tube);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.092, 0.14, 10), nozzleMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.z = 0.31;
    pod.add(nozzle);

    const flameGroup = new THREE.Group();
    flameGroup.position.set(0, 0, 0.38);
    const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.85, 8), flameOuterMat);
    outerCone.rotation.x = Math.PI / 2;
    outerCone.position.z = 0.42;
    flameGroup.add(outerCone);

    const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.52, 8), flameCoreMat);
    innerCone.rotation.x = Math.PI / 2;
    innerCone.position.z = 0.26;
    flameGroup.add(innerCone);

    flameGroup.visible = false;
    pod.add(flameGroup);
    nitroFlames.push(flameGroup);
    nitroKit.add(pod);
  }
  // Aerodynamic spoiler fin
  const aeroTail = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.04, 0.18), canisterMat);
  aeroTail.position.set(0, 0.96, 0.84);
  aeroTail.rotation.x = 0.22;
  nitroKit.add(aeroTail);
  nitroKit.visible = false;
  tiltGroup.add(nitroKit);

  // 2) Aero Glider: Folding mechanical glider sail wings mounted behind saddle (unfold wide during Instant Takeoff!)
  const aeroKit = new THREE.Group();
  aeroKit.position.set(0, 1.15, 0.42);
  const wingSailMat = new THREE.MeshStandardMaterial({
    color: 0xffd15c,
    emissive: new THREE.Color(0xc96b08),
    emissiveIntensity: 0.15,
    roughness: 0.35,
    metalness: 0.18,
    side: THREE.DoubleSide,
  });
  const wingSparMat = new THREE.MeshStandardMaterial({ color: 0xfefefe, roughness: 0.3, metalness: 0.5 });
  const gliderPack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.24), wingSparMat);
  aeroKit.add(gliderPack);

  const leftGliderWing = new THREE.Group();
  leftGliderWing.position.set(-0.14, 0.04, 0);
  const lBlade = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.045, 0.46), wingSailMat);
  lBlade.position.set(-0.68, 0, 0.04);
  leftGliderWing.add(lBlade);
  const lTip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.34), bikeMat);
  lTip.position.set(-1.42, 0.04, 0.08);
  lTip.rotation.z = -0.22;
  leftGliderWing.add(lTip);
  aeroKit.add(leftGliderWing);

  const rightGliderWing = new THREE.Group();
  rightGliderWing.position.set(0.14, 0.04, 0);
  const rBlade = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.045, 0.46), wingSailMat);
  rBlade.position.set(0.68, 0, 0.04);
  rightGliderWing.add(rBlade);
  const rTip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.34), bikeMat);
  rTip.position.set(1.42, 0.04, 0.08);
  rTip.rotation.z = 0.22;
  rightGliderWing.add(rTip);
  aeroKit.add(rightGliderWing);
  aeroKit.visible = false;
  tiltGroup.add(aeroKit);

  // 3) Offroad Tank: Reinforced front bull-bar + amber trail headlights + thick twin rear shock absorbers
  const offroadKit = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x384654, roughness: 0.42, metalness: 0.72 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffe066,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  const bullBar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.042, 8, 14, Math.PI), steelMat);
  bullBar.position.set(0, 0.72, -0.78);
  bullBar.rotation.x = Math.PI * 0.15;
  offroadKit.add(bullBar);

  for (const side of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 8), lampMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(side * 0.2, 0.94, -0.75);
    offroadKit.add(lamp);

    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 8), lampMat);
    shock.position.set(side * 0.15, 0.62, 0.45);
    shock.rotation.x = -0.58;
    offroadKit.add(shock);
  }
  offroadKit.visible = false;
  tiltGroup.add(offroadKit);

  // Active Skill Aura Meshes (Shield Emerald Dome & Magnet Cyan Ring)
  const shieldBubbleMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.24,
    wireframe: false,
    depthWrite: false,
  });
  const shieldBubble = new THREE.Mesh(new THREE.SphereGeometry(1.42, 18, 14), shieldBubbleMat);
  shieldBubble.position.set(0, 1.18, 0);
  shieldBubble.visible = false;
  tiltGroup.add(shieldBubble);

  const magnetRingMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const magnetRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.48, 28), magnetRingMat);
  magnetRing.rotation.x = -Math.PI / 2;
  magnetRing.position.set(0, 0.28, 0);
  magnetRing.visible = false;
  tiltGroup.add(magnetRing);

  const baseColor = new THREE.Color(bikeHex);
  const flashEmissive = new THREE.Color(0xff5a36);
  const goldenEmissive = new THREE.Color(0xf6b922);
  const goldenFeatherColor = new THREE.Color(0xfff1a8);
  const normalFeatherColor = new THREE.Color(0xfefdf8);
  const goldenBikeColor = new THREE.Color(0xffd24c);
  const black = new THREE.Color(0x000000);
  let goldenOn = false;

  const setBikeType = (bikeType: BikeTypeId) => {
    nitroKit.visible = bikeType === 'nitro';
    aeroKit.visible = bikeType === 'aero';
    offroadKit.visible = bikeType === 'offroad';
    // Classic woven rattan basket stays prominent on Cruiser & Aero, tucked away on Nitro/Offroad
    basket.visible = bikeType === 'cruiser' || bikeType === 'aero';
    basketRim.visible = basket.visible;
    // Slightly chunkier wheels for Offroad Tank!
    const wheelScale = bikeType === 'offroad' ? 1.14 : 1.0;
    rearWheel.scale.set(bikeType === 'offroad' ? 1.45 : 1.0, wheelScale, wheelScale);
    frontWheel.scale.set(bikeType === 'offroad' ? 1.45 : 1.0, wheelScale, wheelScale);
  };

  const setSkillVisual = (skill: BikeSkillKind, active: boolean, clock: number) => {
    // Nitro twin jet flames
    const showFlames = active && skill === 'nitro';
    for (const fg of nitroFlames) {
      fg.visible = showFlames;
      if (showFlames) {
        const pulse = 0.85 + Math.sin(clock * 42) * 0.28;
        fg.scale.set(1, 1, pulse);
      }
    }

    // Aero folding/unfolding glider wings
    if (aeroKit.visible) {
      const unfold = active && skill === 'takeoff' ? 1 : 0;
      const targetFoldY = unfold ? 0 : 0.78;
      const targetFoldZ = unfold ? Math.sin(clock * 10) * 0.08 : -0.35;
      leftGliderWing.rotation.y += (targetFoldY - leftGliderWing.rotation.y) * 0.22;
      rightGliderWing.rotation.y += (-targetFoldY - rightGliderWing.rotation.y) * 0.22;
      leftGliderWing.rotation.z += (targetFoldZ - leftGliderWing.rotation.z) * 0.22;
      rightGliderWing.rotation.z += (-targetFoldZ - rightGliderWing.rotation.z) * 0.22;
      wingSailMat.emissiveIntensity = unfold ? 0.55 : 0.14;
    }

    // Offroad emerald shield bubble
    shieldBubble.visible = active && skill === 'shield';
    if (shieldBubble.visible) {
      const s = 1 + Math.sin(clock * 9) * 0.05;
      shieldBubble.scale.setScalar(s);
    }

    // Cruiser cyan magnet energy ring
    magnetRing.visible = active && skill === 'magnet';
    if (magnetRing.visible) {
      const pulse = 1 + Math.sin(clock * 8) * 0.18;
      magnetRing.scale.setScalar(pulse);
      magnetRing.rotation.z = clock * 2.5;
    }
  };

  return {
    root,
    tiltGroup,
    frontWheel,
    rearWheel,
    steerGroup,
    crankGroup,
    leftLeg,
    rightLeg,
    neckGroup,
    scarfTail,
    capeMesh,
    leftWing,
    rightWing,
    shadowDisc,
    bikeMaterials: [bikeMat],
    setBikeColor: (hex: string) => {
      baseColor.set(hex);
      if (!goldenOn) bikeMat.color.copy(baseColor);
    },
    setBikeType,
    setSkillVisual,
    setHitFlash: (flashing: boolean) => {
      if (flashing) {
        featherWhiteMat.emissive.copy(flashEmissive);
        featherWhiteMat.emissiveIntensity = 0.55;
      } else if (goldenOn) {
        featherWhiteMat.emissive.copy(goldenEmissive);
        featherWhiteMat.emissiveIntensity = 0.36;
      } else {
        featherWhiteMat.emissive.copy(black);
        featherWhiteMat.emissiveIntensity = 0;
      }
    },
    setGoldenMode: (active: boolean) => {
      if (goldenOn === active) return;
      goldenOn = active;
      featherWhiteMat.color.copy(active ? goldenFeatherColor : normalFeatherColor);
      featherWhiteMat.emissive.copy(active ? goldenEmissive : black);
      featherWhiteMat.emissiveIntensity = active ? 0.36 : 0;
      bikeMat.color.copy(active ? goldenBikeColor : baseColor);
      bikeMat.emissive.copy(active ? goldenEmissive : black);
      bikeMat.emissiveIntensity = active ? 0.28 : 0;
    },
    setHat: (hat: PelicanHatId) => {
      hatGroups.bucket.visible = hat === 'bucket';
      hatGroups.straw.visible = hat === 'straw';
      hatGroups.captain.visible = hat === 'captain';
      hatGroups.aviator.visible = hat === 'aviator';
      hatGroups.pirate.visible = hat === 'pirate';
      hatGroups.crown.visible = hat === 'crown';
      hatGroups.poseidon.visible = hat === 'poseidon';
      hatGroups.sunset_visor.visible = hat === 'sunset_visor';
      hatGroups.coral_crown.visible = hat === 'coral_crown';
    },
    setAccessory: (accessory: PelicanAccessoryId) => {
      accessoryGroups.sunglasses.visible = accessory === 'sunglasses';
      accessoryGroups.goggles.visible = accessory === 'goggles';
      accessoryGroups.lei.visible = accessory === 'lei';
      accessoryGroups.cape.visible = accessory === 'cape';
      accessoryGroups.star_wings.visible = accessory === 'star_wings';
      accessoryGroups.tropical_scarf.visible = accessory === 'tropical_scarf';
      accessoryGroups.neon_cape.visible = accessory === 'neon_cape';
    },
  };
}

/**
 * Collectible tropical fish (pooled GPU geometries & materials for zero-stutter chunk streaming).
 */
export function createFishMesh(colorIndex: number): THREE.Group {
  const palette = [0x2ec4e6, 0xff7559, 0xffca3a];
  const finPalette = [0x8ef3ff, 0xffc66d, 0xff8c42];
  const idx = Math.abs(colorIndex) % palette.length;

  const group = new THREE.Group();
  const bodyMat = cachedMat(`fish_body_${idx}`, () =>
    new THREE.MeshStandardMaterial({ color: palette[idx], roughness: 0.28, metalness: 0.12 })
  );
  const finMat = cachedMat(`fish_fin_${idx}`, () =>
    new THREE.MeshStandardMaterial({ color: finPalette[idx], roughness: 0.45, metalness: 0.05 })
  );
  const eyeMat = cachedMat('fish_eye', () =>
    new THREE.MeshStandardMaterial({ color: 0x162230, roughness: 0.15 })
  );

  const body = new THREE.Mesh(
    cachedGeo('fish_body', () => new THREE.SphereGeometry(0.28, 10, 8)),
    bodyMat
  );
  body.scale.set(0.62, 0.85, 1.35);
  body.castShadow = true;
  group.add(body);

  const tail = new THREE.Mesh(
    cachedGeo('fish_tail', () => new THREE.ConeGeometry(0.2, 0.3, 6)),
    finMat
  );
  tail.rotation.x = Math.PI / 2;
  tail.scale.set(0.35, 1, 1);
  tail.position.set(0, 0, 0.42);
  group.add(tail);

  const dorsal = new THREE.Mesh(
    cachedGeo('fish_dorsal', () => new THREE.ConeGeometry(0.12, 0.22, 6)),
    finMat
  );
  dorsal.position.set(0, 0.24, 0.05);
  dorsal.rotation.x = -0.35;
  dorsal.scale.set(0.35, 1, 1);
  group.add(dorsal);

  const eyeGeo = cachedGeo('fish_eye', () => new THREE.SphereGeometry(0.045, 6, 6));
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.13, 0.06, -0.22);
    group.add(eye);
  }

  return group;
}

/**
 * Hazard 1: Striped coral-red & white boardwalk construction barricade (pooled).
 */
export function createBarricadeMesh(barricadeTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const legMat = cachedMat('barricade_leg', () =>
    new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.72 })
  );
  const plankMat = cachedTexMat(barricadeTex, 'barricade_plank', () =>
    new THREE.MeshStandardMaterial({ map: barricadeTex, color: 0xffffff, roughness: 0.55 })
  );

  const board = new THREE.Mesh(
    cachedGeo('barricade_board', () => new THREE.BoxGeometry(1.55, 0.38, 0.14)),
    plankMat
  );
  board.position.set(0, 0.68, 0);
  board.castShadow = true;
  group.add(board);

  const lowerBoard = new THREE.Mesh(
    cachedGeo('barricade_lower', () => new THREE.BoxGeometry(1.45, 0.16, 0.1)),
    legMat
  );
  lowerBoard.position.set(0, 0.34, 0);
  group.add(lowerBoard);

  const legGeo = cachedGeo('barricade_leg', () => new THREE.BoxGeometry(0.1, 0.92, 0.1));
  for (const side of [-0.62, 0.62]) {
    for (const tilt of [-0.18, 0.18]) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(side, 0.44, tilt * 0.8);
      leg.rotation.x = tilt;
      leg.castShadow = true;
      group.add(leg);
    }
  }
  return group;
}

/**
 * Hazard 2 / Ambient Shore Decor: Scuttling coastal red crab with raised pincers (pooled).
 */
export function createCrabMesh(): THREE.Group {
  const group = new THREE.Group();
  const shellMat = cachedMat('crab_shell', () =>
    new THREE.MeshStandardMaterial({ color: 0xe64838, roughness: 0.35, metalness: 0.08 })
  );
  const clawMat = cachedMat('crab_claw', () =>
    new THREE.MeshStandardMaterial({ color: 0xff6b52, roughness: 0.45 })
  );
  const eyeMat = cachedMat('crab_eye', () =>
    new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.15 })
  );

  const shell = new THREE.Mesh(
    cachedGeo('crab_shell', () => new THREE.SphereGeometry(0.34, 10, 8)),
    shellMat
  );
  shell.scale.set(1.25, 0.62, 0.92);
  shell.position.set(0, 0.28, 0);
  shell.castShadow = true;
  group.add(shell);

  const armGeo = cachedGeo('crab_arm', () => new THREE.CylinderGeometry(0.05, 0.04, 0.28, 6));
  const clawGeo = cachedGeo('crab_claw', () => new THREE.SphereGeometry(0.13, 8, 6));
  const eyeGeo = cachedGeo('crab_eye', () => new THREE.SphereGeometry(0.055, 6, 6));
  const legGeo = cachedGeo('crab_leg', () => new THREE.CylinderGeometry(0.03, 0.02, 0.34, 5));

  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(armGeo, clawMat);
    arm.position.set(side * 0.38, 0.42, -0.18);
    arm.rotation.z = -side * 0.5;
    group.add(arm);

    const claw = new THREE.Mesh(clawGeo, clawMat);
    claw.scale.set(1.2, 0.85, 0.9);
    claw.position.set(side * 0.48, 0.56, -0.22);
    group.add(claw);

    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.14, 0.52, -0.18);
    group.add(eye);

    for (let l = -1; l <= 1; l++) {
      const leg = new THREE.Mesh(legGeo, shellMat);
      leg.position.set(side * 0.44, 0.16, l * 0.16);
      leg.rotation.z = side * 0.95;
      group.add(leg);
    }
  }
  return group;
}

/**
 * Hazard 3 / Ambient Bird: Coastal Seagull with animated flapping wings (pooled).
 */
export function createSeagullMesh(): { group: THREE.Group; leftWing: THREE.Mesh; rightWing: THREE.Mesh } {
  const group = new THREE.Group();
  const whiteMat = cachedMat('gull_white', () =>
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 })
  );
  const tipMat = cachedMat('gull_tip', () =>
    new THREE.MeshStandardMaterial({ color: 0x3b4859, roughness: 0.72 })
  );
  const beakMat = cachedMat('gull_beak', () =>
    new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.4 })
  );

  const body = new THREE.Mesh(
    cachedGeo('gull_body', () => new THREE.SphereGeometry(0.24, 10, 8)),
    whiteMat
  );
  body.scale.set(0.8, 0.75, 1.8);
  group.add(body);

  const head = new THREE.Mesh(
    cachedGeo('gull_head', () => new THREE.SphereGeometry(0.15, 8, 8)),
    whiteMat
  );
  head.position.set(0, 0.12, -0.34);
  group.add(head);

  const beak = new THREE.Mesh(
    cachedGeo('gull_beak', () => new THREE.ConeGeometry(0.055, 0.24, 6)),
    beakMat
  );
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 0.11, -0.52);
  group.add(beak);

  const wingGeo = cachedGeo('gull_wing', () => new THREE.BoxGeometry(0.68, 0.05, 0.24));
  const leftWing = new THREE.Mesh(wingGeo, tipMat);
  leftWing.position.set(-0.42, 0.05, -0.02);
  const rightWing = new THREE.Mesh(wingGeo, tipMat);
  rightWing.position.set(0.42, 0.05, -0.02);
  group.add(leftWing, rightWing);

  return { group, leftWing, rightWing };
}

/**
 * Ambient High-Altitude Soaring Albatross (~2.8m graceful oceanic wingspan, off-axis background decor).
 */
export function createAlbatrossMesh(): {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
} {
  const group = new THREE.Group();
  const whiteMat = cachedMat('alba_white', () =>
    new THREE.MeshStandardMaterial({ color: 0xfbfaf6, roughness: 0.62 })
  );
  const slateMat = cachedMat('alba_slate', () =>
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.68 })
  );
  const beakMat = cachedMat('alba_beak', () =>
    new THREE.MeshStandardMaterial({ color: 0xf5b963, roughness: 0.38 })
  );

  const body = new THREE.Mesh(
    cachedGeo('alba_body', () => new THREE.SphereGeometry(0.28, 10, 8)),
    whiteMat
  );
  body.scale.set(0.78, 0.72, 2.25);
  group.add(body);

  const head = new THREE.Mesh(
    cachedGeo('alba_head', () => new THREE.SphereGeometry(0.17, 10, 8)),
    whiteMat
  );
  head.position.set(0, 0.1, -0.55);
  group.add(head);

  const beak = new THREE.Mesh(
    cachedGeo('alba_beak', () => new THREE.ConeGeometry(0.06, 0.34, 6)),
    beakMat
  );
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 0.09, -0.78);
  group.add(beak);

  const tail = new THREE.Mesh(
    cachedGeo('alba_tail', () => new THREE.ConeGeometry(0.16, 0.42, 5)),
    slateMat
  );
  tail.rotation.x = Math.PI / 2;
  tail.scale.set(1.2, 1, 0.25);
  tail.position.set(0, 0.02, 0.72);
  group.add(tail);

  const innerWingGeo = cachedGeo('alba_wing_inner', () => new THREE.BoxGeometry(0.88, 0.055, 0.32));
  const outerWingGeo = cachedGeo('alba_wing_outer', () => new THREE.BoxGeometry(0.76, 0.042, 0.21));

  const makeWing = (side: number) => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.16, 0.05, -0.05);
    const inner = new THREE.Mesh(innerWingGeo, whiteMat);
    inner.position.set(side * 0.44, 0, 0);
    wg.add(inner);
    const outer = new THREE.Mesh(outerWingGeo, slateMat);
    outer.position.set(side * 1.16, -0.02, 0.1);
    outer.rotation.y = -side * 0.18;
    wg.add(outer);
    return wg;
  };

  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  group.add(leftWing, rightWing);

  return { group, leftWing, rightWing };
}

/**
 * Boost Pad Ramp: Angled wooden ramp with glowing teal-and-gold chevrons (pooled).
 */
export function createBoostRampMesh(rampTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const deckMat = cachedTexMat(rampTex, 'ramp_deck', () =>
    new THREE.MeshStandardMaterial({
      map: rampTex,
      color: 0xffffff,
      roughness: 0.35,
      emissive: new THREE.Color(0x0c4a5e),
      emissiveIntensity: 0.25,
    })
  );
  const sideMat = cachedMat('ramp_side', () =>
    new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.75 })
  );

  const rampSlope = new THREE.Mesh(
    cachedGeo('ramp_slope', () => new THREE.BoxGeometry(1.55, 0.14, 2.5)),
    deckMat
  );
  rampSlope.position.set(0, 0.24, 0);
  rampSlope.rotation.x = 0.22;
  group.add(rampSlope);

  const railGeo = cachedGeo('ramp_rail', () => new THREE.BoxGeometry(0.1, 0.22, 2.5));
  for (const side of [-0.78, 0.78]) {
    const rail = new THREE.Mesh(railGeo, sideMat);
    rail.position.set(side, 0.26, 0);
    rail.rotation.x = 0.22;
    group.add(rail);
  }
  return group;
}

/**
 * Dynamic Obstacle 1: Scattered loose boardwalk planks + caution cone & splinters (pooled).
 */
export function createScatteredPlanksMesh(woodTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const plankMat = cachedTexMat(woodTex, 'splank_wood', () =>
    new THREE.MeshStandardMaterial({ map: woodTex, color: 0xd9a874, roughness: 0.84 })
  );
  const darkPlankMat = cachedMat('splank_dark', () =>
    new THREE.MeshStandardMaterial({ color: 0x8a5b36, roughness: 0.88 })
  );
  const nailMat = cachedMat('splank_nail', () =>
    new THREE.MeshStandardMaterial({ color: 0x454e59, roughness: 0.45, metalness: 0.7 })
  );
  const coneMat = cachedMat('splank_cone', () =>
    new THREE.MeshStandardMaterial({ color: 0xff6b2b, roughness: 0.42 })
  );
  const coneStripeMat = cachedMat('splank_cone_stripe', () =>
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
  );

  const unitPlankGeo = cachedGeo('splank_unit', () => new THREE.BoxGeometry(1, 1, 1));
  const nailGeo = cachedGeo('splank_nail', () => new THREE.CylinderGeometry(0.018, 0.018, 0.08, 5));

  const specs: Array<[number, number, number, number, number, number, number, boolean]> = [
    [-0.18, 0.08, 0.05, 1.38, 0.08, 0.26, 0.28, false],
    [0.24, 0.14, -0.18, 1.24, 0.075, 0.24, -0.44, true],
    [-0.08, 0.2, 0.22, 1.12, 0.07, 0.22, 0.62, false],
    [0.32, 0.07, 0.28, 0.85, 0.07, 0.2, -0.16, true],
  ];

  for (const [x, y, z, w, h, d, ry, dark] of specs) {
    const plank = new THREE.Mesh(unitPlankGeo, dark ? darkPlankMat : plankMat);
    plank.scale.set(w, h, d);
    plank.position.set(x, y, z);
    plank.rotation.y = ry;
    plank.rotation.z = (dark ? 1 : -1) * 0.07;
    plank.castShadow = true;
    plank.receiveShadow = true;
    group.add(plank);

    const nail = new THREE.Mesh(nailGeo, nailMat);
    nail.position.set(x + w * 0.32 * Math.cos(ry), y + 0.06, z - w * 0.32 * Math.sin(ry));
    group.add(nail);
  }

  const cone = new THREE.Mesh(
    cachedGeo('splank_cone', () => new THREE.ConeGeometry(0.16, 0.44, 8)),
    coneMat
  );
  cone.position.set(-0.62, 0.22, -0.12);
  cone.rotation.z = 0.22;
  cone.castShadow = true;
  group.add(cone);

  const stripe = new THREE.Mesh(
    cachedGeo('splank_cone_stripe', () => new THREE.CylinderGeometry(0.085, 0.12, 0.11, 8)),
    coneStripeMat
  );
  stripe.position.set(-0.6, 0.24, -0.12);
  stripe.rotation.z = 0.22;
  group.add(stripe);

  return group;
}

/**
 * Dynamic Obstacle 2: Glossy 6-panel bouncing coastal beach ball (pooled texture, geo & materials!).
 */
export function createBeachBallMesh(): { group: THREE.Group; ball: THREE.Group } {
  const group = new THREE.Group();
  const ball = new THREE.Group();
  ball.position.y = 0.46;
  group.add(ball);

  const tex = getSharedBeachBallTexture();
  const ballMat = cachedTexMat(tex, 'beach_ball_mat', () =>
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.22, metalness: 0.06 })
  );
  const sphere = new THREE.Mesh(
    cachedGeo('beach_ball_sphere', () => new THREE.SphereGeometry(0.46, 16, 12)),
    ballMat
  );
  sphere.castShadow = true;
  ball.add(sphere);

  const capMat = cachedMat('beach_ball_cap', () =>
    new THREE.MeshStandardMaterial({ color: 0xff5a4f, roughness: 0.28 })
  );
  const capGeo = cachedGeo('beach_ball_cap', () => new THREE.CylinderGeometry(0.11, 0.11, 0.025, 10));
  for (const dir of [-1, 1]) {
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = dir * 0.455;
    ball.add(cap);
  }

  return { group, ball };
}

/**
 * Dynamic Obstacle 3: Strolling Coastal Tourist NPC (pooled GPU resources).
 */
export function createTouristNpcMesh(variantIndex: number): {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
} {
  const group = new THREE.Group();
  const shirtPalette = [0xff6b57, 0x2ec4b6, 0xffc43d, 0x8b7cf6];
  const shortsPalette = [0x2b4c7e, 0xe89b3c, 0x3b6e5c, 0xd65a6e];
  const idx = Math.abs(variantIndex) % shirtPalette.length;

  const skinMat = cachedMat('tourist_skin', () =>
    new THREE.MeshStandardMaterial({ color: 0xf7cfa8, roughness: 0.72 })
  );
  const shirtMat = cachedMat(`tourist_shirt_${idx}`, () =>
    new THREE.MeshStandardMaterial({ color: shirtPalette[idx], roughness: 0.68 })
  );
  const shortsMat = cachedMat(`tourist_shorts_${idx}`, () =>
    new THREE.MeshStandardMaterial({ color: shortsPalette[idx], roughness: 0.78 })
  );
  const hatMat = cachedMat('tourist_hat', () =>
    new THREE.MeshStandardMaterial({ color: 0xf2d28b, roughness: 0.85 })
  );
  const ribbonMat = cachedMat('tourist_ribbon', () =>
    new THREE.MeshStandardMaterial({ color: 0xf05d4e, roughness: 0.6 })
  );
  const darkMat = cachedMat('tourist_dark', () =>
    new THREE.MeshStandardMaterial({ color: 0x1c2530, roughness: 0.25, metalness: 0.3 })
  );

  const torso = new THREE.Mesh(
    cachedGeo('tourist_torso', () => new THREE.CylinderGeometry(0.24, 0.28, 0.62, 10)),
    shirtMat
  );
  torso.position.y = 0.86;
  torso.castShadow = true;
  group.add(torso);

  const shorts = new THREE.Mesh(
    cachedGeo('tourist_shorts', () => new THREE.CylinderGeometry(0.27, 0.25, 0.24, 10)),
    shortsMat
  );
  shorts.position.y = 0.48;
  group.add(shorts);

  const head = new THREE.Mesh(
    cachedGeo('tourist_head', () => new THREE.SphereGeometry(0.21, 12, 10)),
    skinMat
  );
  head.position.y = 1.34;
  head.castShadow = true;
  group.add(head);

  const shades = new THREE.Mesh(
    cachedGeo('tourist_shades', () => new THREE.BoxGeometry(0.3, 0.075, 0.08)),
    darkMat
  );
  shades.position.set(0, 1.36, 0.18);
  group.add(shades);

  const brim = new THREE.Mesh(
    cachedGeo('tourist_brim', () => new THREE.CylinderGeometry(0.38, 0.4, 0.04, 12)),
    hatMat
  );
  brim.position.y = 1.5;
  brim.castShadow = true;
  group.add(brim);

  const crown = new THREE.Mesh(
    cachedGeo('tourist_crown', () => new THREE.CylinderGeometry(0.19, 0.22, 0.16, 10)),
    hatMat
  );
  crown.position.y = 1.59;
  group.add(crown);

  const band = new THREE.Mesh(
    cachedGeo('tourist_band', () => new THREE.CylinderGeometry(0.225, 0.228, 0.045, 10)),
    ribbonMat
  );
  band.position.y = 1.53;
  group.add(band);

  const cameraBody = new THREE.Mesh(
    cachedGeo('tourist_cam', () => new THREE.BoxGeometry(0.18, 0.12, 0.08)),
    darkMat
  );
  cameraBody.position.set(0, 0.92, 0.26);
  group.add(cameraBody);

  const legGeo = cachedGeo('tourist_leg', () => new THREE.CylinderGeometry(0.068, 0.058, 0.46, 8));
  const leftLeg = new THREE.Mesh(legGeo, skinMat);
  leftLeg.position.set(-0.11, 0.24, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, skinMat);
  rightLeg.position.set(0.11, 0.24, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  const armGeo = cachedGeo('tourist_arm', () => new THREE.CylinderGeometry(0.055, 0.05, 0.44, 8));
  const leftArm = new THREE.Mesh(armGeo, skinMat);
  leftArm.position.set(-0.32, 0.88, 0);
  leftArm.rotation.z = 0.22;
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, skinMat);
  rightArm.position.set(0.32, 0.88, 0);
  rightArm.rotation.z = -0.22;
  group.add(rightArm);

  return { group, leftLeg, rightLeg, leftArm, rightArm };
}

/**
 * Lush Tropical Coconut Palm Tree with arched two-segment drooping fronds (pooled).
 */
export function createPalmTreeMesh(shadowTexture?: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = cachedMat('palm_trunk', () =>
    new THREE.MeshStandardMaterial({ color: 0x875835, roughness: 0.88 })
  );
  const leafDarkMat = cachedMat('palm_leaf_dark', () =>
    new THREE.MeshStandardMaterial({ color: 0x3b9c42, roughness: 0.68, side: THREE.DoubleSide })
  );
  const leafBrightMat = cachedMat('palm_leaf_bright', () =>
    new THREE.MeshStandardMaterial({ color: 0x58ba4c, roughness: 0.62, side: THREE.DoubleSide })
  );
  const coconutMat = cachedMat('palm_coconut', () =>
    new THREE.MeshStandardMaterial({ color: 0x5a381e, roughness: 0.78 })
  );

  if (shadowTexture) {
    const shMat = cachedTexMat(shadowTexture, 'palm_shadow', () =>
      new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.72 })
    );
    const shadow = new THREE.Mesh(cachedGeo('palm_shadow', () => new THREE.PlaneGeometry(5.6, 5.6)), shMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(1.25, 0.04, 0.4);
    group.add(shadow);
  }

  const trunkGeo = cachedGeo('palm_trunk', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.28, 1.5, 0.1),
      new THREE.Vector3(0.58, 3.1, 0.22),
      new THREE.Vector3(0.76, 4.6, 0.12),
    ]);
    return new THREE.TubeGeometry(curve, 10, 0.2, 7, false);
  });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.castShadow = true;
  group.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(0.76, 4.6, 0.12);
  group.add(crown);

  const nutGeo = cachedGeo('palm_nut', () => new THREE.SphereGeometry(0.18, 7, 7));
  for (let c = 0; c < 3; c++) {
    const a = (c * Math.PI * 2) / 3;
    const nut = new THREE.Mesh(nutGeo, coconutMat);
    nut.position.set(Math.cos(a) * 0.22, -0.14, Math.sin(a) * 0.22);
    crown.add(nut);
  }

  const innerGeo = cachedGeo('palm_frond_inner', () => {
    const g = new THREE.SphereGeometry(0.42, 7, 5);
    g.scale(0.85, 0.16, 2.2);
    return g;
  });
  const outerGeo = cachedGeo('palm_frond_outer', () => {
    const g = new THREE.ConeGeometry(0.42, 1.85, 5);
    g.scale(1.0, 1.0, 0.14);
    return g;
  });

  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const frondGroup = new THREE.Group();
    frondGroup.rotation.y = angle;

    const inner = new THREE.Mesh(innerGeo, leafDarkMat);
    inner.position.set(0, 0.22, 0.82);
    inner.rotation.x = -0.22;
    inner.castShadow = true;
    frondGroup.add(inner);

    const tip = new THREE.Mesh(outerGeo, leafBrightMat);
    tip.position.set(0, -0.18, 2.18);
    tip.rotation.x = Math.PI * 0.68;
    tip.castShadow = true;
    frondGroup.add(tip);

    crown.add(frondGroup);
  }

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + 0.35;
    const frondGroup = new THREE.Group();
    frondGroup.rotation.y = angle;

    const leaf = new THREE.Mesh(innerGeo, leafBrightMat);
    leaf.scale.set(0.72, 0.72, 0.78);
    leaf.position.set(0, 0.56, 0.64);
    leaf.rotation.x = -0.58;
    frondGroup.add(leaf);

    crown.add(frondGroup);
  }

  return group;
}

/**
 * Striped Coral & White Beach Umbrella (pooled).
 */
export function createBeachUmbrellaMesh(stripeTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const poleMat = cachedMat('umb_pole', () =>
    new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.55 })
  );
  const canopyMat = cachedTexMat(stripeTex, 'umb_canopy', () =>
    new THREE.MeshStandardMaterial({ map: stripeTex, color: 0xffffff, roughness: 0.72, side: THREE.DoubleSide })
  );

  const pole = new THREE.Mesh(
    cachedGeo('umb_pole', () => new THREE.CylinderGeometry(0.055, 0.055, 2.55, 8)),
    poleMat
  );
  pole.position.y = 1.25;
  group.add(pole);

  const canopy = new THREE.Mesh(
    cachedGeo('umb_canopy', () => new THREE.ConeGeometry(1.75, 0.62, 10, 1, true)),
    canopyMat
  );
  canopy.position.y = 2.42;
  canopy.castShadow = true;
  group.add(canopy);

  const finial = new THREE.Mesh(
    cachedGeo('umb_finial', () => new THREE.SphereGeometry(0.09, 7, 7)),
    poleMat
  );
  finial.position.y = 2.75;
  group.add(finial);

  return group;
}

/**
 * Striped Coral & White Beach Lounger with teal towel (pooled).
 */
export function createBeachLoungerMesh(stripeTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const frameMat = cachedMat('lng_frame', () =>
    new THREE.MeshStandardMaterial({ color: 0xfaf7f2, roughness: 0.6 })
  );
  const fabricMat = cachedTexMat(stripeTex, 'lng_fabric', () =>
    new THREE.MeshStandardMaterial({ map: stripeTex, color: 0xffffff, roughness: 0.78 })
  );
  const towelMat = cachedMat('lng_towel', () =>
    new THREE.MeshStandardMaterial({ color: 0x3ec6b8, roughness: 0.88 })
  );

  const bed = new THREE.Mesh(cachedGeo('lng_bed', () => new THREE.BoxGeometry(0.95, 0.1, 1.55)), fabricMat);
  bed.position.set(0, 0.34, 0.15);
  group.add(bed);

  const back = new THREE.Mesh(cachedGeo('lng_back', () => new THREE.BoxGeometry(0.95, 0.1, 0.8)), fabricMat);
  back.position.set(0, 0.58, -0.82);
  back.rotation.x = 0.68;
  group.add(back);

  const towel = new THREE.Mesh(cachedGeo('lng_towel', () => new THREE.BoxGeometry(0.66, 0.07, 0.42)), towelMat);
  towel.position.set(0, 0.42, 0.45);
  group.add(towel);

  const legGeo = cachedGeo('lng_leg', () => new THREE.CylinderGeometry(0.03, 0.03, 0.34, 6));
  for (const sx of [-0.42, 0.42]) {
    for (const sz of [-0.65, 0.75]) {
      const leg = new THREE.Mesh(legGeo, frameMat);
      leg.position.set(sx, 0.17, sz);
      group.add(leg);
    }
  }
  return group;
}

/**
 * Cute Pastel Coastal Beach Cabana Hut (pooled).
 */
export function createBeachCabanaMesh(roofHex = 0x9aa8ef, shadowTexture?: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const wallMat = cachedMat('cab_wall', () =>
    new THREE.MeshStandardMaterial({ color: 0xfdfaf2, roughness: 0.76 })
  );
  const roofMat = cachedMat(`cab_roof_${roofHex}`, () =>
    new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.62 })
  );
  const trimMat = cachedMat('cab_trim', () =>
    new THREE.MeshStandardMaterial({ color: 0xe3a86b, roughness: 0.72 })
  );
  const windowMat = cachedMat('cab_win', () =>
    new THREE.MeshStandardMaterial({ color: 0x74d4e8, roughness: 0.25, metalness: 0.15 })
  );

  if (shadowTexture) {
    const shMat = cachedTexMat(shadowTexture, 'cab_shadow', () =>
      new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.34 })
    );
    const sh = new THREE.Mesh(cachedGeo('cab_shadow', () => new THREE.PlaneGeometry(4.4, 4.0)), shMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0.55, 0.04, 0.3);
    group.add(sh);
  }

  const base = new THREE.Mesh(cachedGeo('cab_base', () => new THREE.BoxGeometry(3.0, 2.25, 2.65)), wallMat);
  base.position.y = 1.12;
  base.castShadow = true;
  group.add(base);

  const roof = new THREE.Mesh(cachedGeo('cab_roof', () => new THREE.ConeGeometry(2.55, 1.45, 4)), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 2.95;
  roof.castShadow = true;
  group.add(roof);

  const win = new THREE.Mesh(cachedGeo('cab_win', () => new THREE.BoxGeometry(1.15, 0.75, 0.08)), windowMat);
  win.position.set(0, 1.42, 1.34);
  group.add(win);

  const counter = new THREE.Mesh(cachedGeo('cab_counter', () => new THREE.BoxGeometry(1.65, 0.14, 0.5)), trimMat);
  counter.position.set(0, 1.0, 1.48);
  group.add(counter);

  return group;
}

/**
 * Iconic Red-and-White Stilted Coastal Lifeguard Tower (pooled).
 */
export function createLifeguardTowerMesh(
  stripeTex: THREE.Texture,
  shadowTexture?: THREE.Texture
): THREE.Group {
  const group = new THREE.Group();
  const whiteMat = cachedMat('lg_white', () =>
    new THREE.MeshStandardMaterial({ color: 0xfbf9f4, roughness: 0.6 })
  );
  const woodMat = cachedMat('lg_wood', () =>
    new THREE.MeshStandardMaterial({ color: 0xd39e68, roughness: 0.78 })
  );
  const redMat = cachedMat('lg_red', () =>
    new THREE.MeshStandardMaterial({ color: 0xec5646, roughness: 0.55 })
  );
  const roofMat = cachedTexMat(stripeTex, 'lg_roof', () =>
    new THREE.MeshStandardMaterial({ map: stripeTex, color: 0xffffff, roughness: 0.65 })
  );

  if (shadowTexture) {
    const shMat = cachedTexMat(shadowTexture, 'lg_shadow', () =>
      new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.36 })
    );
    const sh = new THREE.Mesh(cachedGeo('lg_shadow', () => new THREE.PlaneGeometry(4.8, 4.8)), shMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0.75, 0.04, 0.4);
    group.add(sh);
  }

  const legGeo = cachedGeo('lg_leg', () => new THREE.BoxGeometry(0.18, 2.7, 0.18));
  for (const sx of [-1.05, 1.05]) {
    for (const sz of [-1.05, 1.05]) {
      const leg = new THREE.Mesh(legGeo, whiteMat);
      leg.position.set(sx, 1.32, sz);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  const deck = new THREE.Mesh(cachedGeo('lg_deck', () => new THREE.BoxGeometry(2.65, 0.18, 2.65)), woodMat);
  deck.position.y = 2.65;
  deck.castShadow = true;
  group.add(deck);

  const railXGeo = cachedGeo('lg_railx', () => new THREE.BoxGeometry(2.55, 0.1, 0.1));
  const railZGeo = cachedGeo('lg_railz', () => new THREE.BoxGeometry(0.1, 0.1, 2.55));
  for (const side of [-1.22, 1.22]) {
    const railX = new THREE.Mesh(railXGeo, whiteMat);
    railX.position.set(0, 3.4, side);
    group.add(railX);
    const railZ = new THREE.Mesh(railZGeo, whiteMat);
    railZ.position.set(side, 3.4, 0);
    group.add(railZ);
  }

  const cabin = new THREE.Mesh(cachedGeo('lg_cabin', () => new THREE.BoxGeometry(1.75, 1.65, 1.75)), whiteMat);
  cabin.position.y = 3.55;
  cabin.castShadow = true;
  group.add(cabin);

  const roof = new THREE.Mesh(cachedGeo('lg_roof', () => new THREE.ConeGeometry(2.0, 1.35, 4)), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 5.05;
  roof.castShadow = true;
  group.add(roof);

  const mast = new THREE.Mesh(cachedGeo('lg_mast', () => new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6)), whiteMat);
  mast.position.y = 6.0;
  group.add(mast);

  const flag = new THREE.Mesh(cachedGeo('lg_flag', () => new THREE.BoxGeometry(0.52, 0.28, 0.04)), redMat);
  flag.position.set(0.26, 6.26, 0);
  group.add(flag);

  const lRailGeo = cachedGeo('lg_lrail', () => new THREE.BoxGeometry(0.08, 2.9, 0.08));
  for (const sx of [-0.28, 0.28]) {
    const rail = new THREE.Mesh(lRailGeo, whiteMat);
    rail.position.set(sx, 1.3, 1.55);
    rail.rotation.x = -0.25;
    group.add(rail);
  }
  const rungGeo = cachedGeo('lg_rung', () => new THREE.BoxGeometry(0.56, 0.06, 0.06));
  for (let r = 0; r < 6; r++) {
    const rung = new THREE.Mesh(rungGeo, whiteMat);
    rung.position.set(0, 0.35 + r * 0.42, 1.8 - r * 0.11);
    group.add(rung);
  }

  const buoy = new THREE.Mesh(cachedGeo('lg_buoy', () => new THREE.TorusGeometry(0.28, 0.08, 7, 12)), redMat);
  buoy.position.set(-0.75, 3.15, 1.32);
  group.add(buoy);

  return group;
}

/**
 * Charming Beach Ice-Cream Kiosk with Giant Swirled Cone Sculpture (pooled).
 */
export function createIceCreamStandMesh(
  stripeTex: THREE.Texture,
  shadowTexture?: THREE.Texture
): THREE.Group {
  const group = new THREE.Group();
  const wallMat = cachedMat('ice_wall', () =>
    new THREE.MeshStandardMaterial({ color: 0xfff8ec, roughness: 0.72 })
  );
  const mintMat = cachedMat('ice_mint', () =>
    new THREE.MeshStandardMaterial({ color: 0x6dd6c8, roughness: 0.65 })
  );
  const coneMat = cachedMat('ice_cone', () =>
    new THREE.MeshStandardMaterial({ color: 0xe3a45d, roughness: 0.78 })
  );
  const creamMat = cachedMat('ice_cream', () =>
    new THREE.MeshStandardMaterial({ color: 0xfff4e0, roughness: 0.45 })
  );
  const berryMat = cachedMat('ice_berry', () =>
    new THREE.MeshStandardMaterial({ color: 0xff8598, roughness: 0.45 })
  );
  const awningMat = cachedTexMat(stripeTex, 'ice_awning', () =>
    new THREE.MeshStandardMaterial({ map: stripeTex, color: 0xffffff, roughness: 0.65 })
  );

  if (shadowTexture) {
    const shMat = cachedTexMat(shadowTexture, 'ice_shadow', () =>
      new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.34 })
    );
    const sh = new THREE.Mesh(cachedGeo('ice_shadow', () => new THREE.PlaneGeometry(4.4, 3.8)), shMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0.5, 0.04, 0.35);
    group.add(sh);
  }

  const base = new THREE.Mesh(cachedGeo('ice_base', () => new THREE.BoxGeometry(2.8, 2.15, 2.3)), wallMat);
  base.position.y = 1.07;
  base.castShadow = true;
  group.add(base);

  const trim = new THREE.Mesh(cachedGeo('ice_trim', () => new THREE.BoxGeometry(2.96, 0.32, 2.46)), mintMat);
  trim.position.y = 2.24;
  group.add(trim);

  const awning = new THREE.Mesh(cachedGeo('ice_awning', () => new THREE.BoxGeometry(2.75, 0.16, 1.15)), awningMat);
  awning.position.set(0, 1.98, 1.52);
  awning.rotation.x = 0.28;
  awning.castShadow = true;
  group.add(awning);

  const counter = new THREE.Mesh(cachedGeo('ice_counter', () => new THREE.BoxGeometry(2.3, 0.14, 0.55)), mintMat);
  counter.position.set(0, 1.05, 1.38);
  group.add(counter);

  const cone = new THREE.Mesh(cachedGeo('ice_cone', () => new THREE.ConeGeometry(0.42, 1.15, 10)), coneMat);
  cone.rotation.x = Math.PI;
  cone.position.set(0, 2.92, 0.1);
  cone.castShadow = true;
  group.add(cone);

  const scoop1 = new THREE.Mesh(cachedGeo('ice_scoop1', () => new THREE.SphereGeometry(0.46, 10, 8)), creamMat);
  scoop1.position.set(0, 3.6, 0.1);
  scoop1.castShadow = true;
  group.add(scoop1);

  const scoop2 = new THREE.Mesh(cachedGeo('ice_scoop2', () => new THREE.SphereGeometry(0.35, 10, 8)), berryMat);
  scoop2.position.set(0, 4.12, 0.1);
  scoop2.castShadow = true;
  group.add(scoop2);

  const swirlTip = new THREE.Mesh(cachedGeo('ice_tip', () => new THREE.ConeGeometry(0.16, 0.34, 8)), creamMat);
  swirlTip.position.set(0, 4.5, 0.1);
  group.add(swirlTip);

  return group;
}

/**
 * Wooden Beach Surfboard Rack holding 3 colorful upright surfboards (pooled).
 */
export function createSurfboardRackMesh(shadowTexture?: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const woodMat = cachedMat('surf_wood', () =>
    new THREE.MeshStandardMaterial({ color: 0xb9824f, roughness: 0.82 })
  );
  const boardColors = [0xf26452, 0x38bdf8, 0xffd15c];

  if (shadowTexture) {
    const shMat = cachedTexMat(shadowTexture, 'surf_shadow', () =>
      new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.32 })
    );
    const sh = new THREE.Mesh(cachedGeo('surf_shadow', () => new THREE.PlaneGeometry(3.2, 2.2)), shMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0.3, 0.04, 0.2);
    group.add(sh);
  }

  const postGeo = cachedGeo('surf_post', () => new THREE.BoxGeometry(0.12, 1.55, 0.12));
  for (const sx of [-1.05, 1.05]) {
    const post = new THREE.Mesh(postGeo, woodMat);
    post.position.set(sx, 0.78, 0);
    group.add(post);
  }
  const bar = new THREE.Mesh(cachedGeo('surf_bar', () => new THREE.BoxGeometry(2.3, 0.12, 0.14)), woodMat);
  bar.position.set(0, 1.15, 0);
  group.add(bar);

  const boardGeo = cachedGeo('surf_board', () => new THREE.SphereGeometry(0.32, 10, 10));
  for (let i = 0; i < 3; i++) {
    const mat = cachedMat(`surf_board_${i}`, () =>
      new THREE.MeshStandardMaterial({ color: boardColors[i], roughness: 0.28, metalness: 0.1 })
    );
    const board = new THREE.Mesh(boardGeo, mat);
    board.scale.set(0.95, 3.6, 0.18);
    board.position.set(-0.68 + i * 0.68, 1.25, 0.14);
    board.rotation.x = -0.18;
    board.rotation.z = (i - 1) * 0.08;
    board.castShadow = true;
    group.add(board);
  }

  return group;
}

/**
 * Cute Beach Sandcastle with 4 turrets and coral flag (pooled).
 */
export function createSandcastleMesh(): THREE.Group {
  const group = new THREE.Group();
  const sandCastleMat = cachedMat('sc_sand', () =>
    new THREE.MeshStandardMaterial({ color: 0xe6c387, roughness: 0.92 })
  );
  const flagMat = cachedMat('sc_flag', () =>
    new THREE.MeshStandardMaterial({ color: 0xf26452, roughness: 0.6 })
  );

  const base = new THREE.Mesh(cachedGeo('sc_base', () => new THREE.BoxGeometry(1.7, 0.68, 1.7)), sandCastleMat);
  base.position.y = 0.34;
  base.castShadow = true;
  group.add(base);

  const towerGeo = cachedGeo('sc_tower', () => new THREE.CylinderGeometry(0.28, 0.32, 1.05, 8));
  const capGeo = cachedGeo('sc_cap', () => new THREE.ConeGeometry(0.33, 0.4, 8));
  for (const sx of [-0.72, 0.72]) {
    for (const sz of [-0.72, 0.72]) {
      const tower = new THREE.Mesh(towerGeo, sandCastleMat);
      tower.position.set(sx, 0.52, sz);
      tower.castShadow = true;
      group.add(tower);

      const cap = new THREE.Mesh(capGeo, sandCastleMat);
      cap.position.set(sx, 1.22, sz);
      group.add(cap);
    }
  }

  const keep = new THREE.Mesh(cachedGeo('sc_keep', () => new THREE.CylinderGeometry(0.34, 0.38, 1.45, 8)), sandCastleMat);
  keep.position.y = 0.72;
  group.add(keep);

  const stick = new THREE.Mesh(cachedGeo('sc_stick', () => new THREE.CylinderGeometry(0.02, 0.02, 0.65, 5)), sandCastleMat);
  stick.position.y = 1.75;
  group.add(stick);

  const flag = new THREE.Mesh(cachedGeo('sc_flag', () => new THREE.BoxGeometry(0.32, 0.18, 0.03)), flagMat);
  flag.position.set(0.16, 1.96, 0);
  group.add(flag);

  return group;
}

/**
 * Sunlit Beach Volleyball Court with white lines, posts, net, and beach ball (pooled).
 */
export function createVolleyballCourtMesh(): THREE.Group {
  const group = new THREE.Group();
  const whiteMat = cachedMat('vb_white', () =>
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
  );
  const netMat = cachedMat('vb_net', () =>
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  const ballMat = cachedMat('vb_ball', () =>
    new THREE.MeshStandardMaterial({ color: 0xffd15c, roughness: 0.35 })
  );

  const lineZGeo = cachedGeo('vb_linez', () => new THREE.BoxGeometry(0.08, 0.03, 5.2));
  for (const sx of [-2.0, 2.0]) {
    const lineZ = new THREE.Mesh(lineZGeo, whiteMat);
    lineZ.position.set(sx, 0.04, 0);
    group.add(lineZ);
  }
  const lineXGeo = cachedGeo('vb_linex', () => new THREE.BoxGeometry(4.08, 0.03, 0.08));
  for (const sz of [-2.6, 2.6]) {
    const lineX = new THREE.Mesh(lineXGeo, whiteMat);
    lineX.position.set(0, 0.04, sz);
    group.add(lineX);
  }

  const postGeo = cachedGeo('vb_post', () => new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6));
  for (const sx of [-2.05, 2.05]) {
    const post = new THREE.Mesh(postGeo, whiteMat);
    post.position.set(sx, 1.1, 0);
    group.add(post);
  }
  const net = new THREE.Mesh(cachedGeo('vb_net', () => new THREE.PlaneGeometry(4.1, 0.78)), netMat);
  net.position.set(0, 1.72, 0);
  group.add(net);

  const topTape = new THREE.Mesh(cachedGeo('vb_tape', () => new THREE.BoxGeometry(4.1, 0.07, 0.05)), whiteMat);
  topTape.position.set(0, 2.12, 0);
  group.add(topTape);

  const ball = new THREE.Mesh(cachedGeo('vb_ball', () => new THREE.SphereGeometry(0.24, 8, 8)), ballMat);
  ball.position.set(0.6, 0.26, 1.15);
  group.add(ball);

  return group;
}

/**
 * Beached Wooden Rowboat resting on the sandy shore (pooled).
 */
export function createBeachedBoatMesh(shadowTexture?: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const hullMat = cachedMat('boat_hull', () =>
    new THREE.MeshStandardMaterial({ color: 0xf7f2e7, roughness: 0.65 })
  );
  const trimMat = cachedMat('boat_trim', () =>
    new THREE.MeshStandardMaterial({ color: 0xc9894c, roughness: 0.78 })
  );

  if (shadowTexture) {
    const shMat = cachedTexMat(shadowTexture, 'boat_shadow', () =>
      new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.3 })
    );
    const sh = new THREE.Mesh(cachedGeo('boat_shadow', () => new THREE.PlaneGeometry(2.2, 4.0)), shMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0.25, 0.04, 0.15);
    group.add(sh);
  }

  const hull = new THREE.Mesh(cachedGeo('boat_hull', () => new THREE.SphereGeometry(0.85, 10, 8)), hullMat);
  hull.scale.set(0.92, 0.45, 2.15);
  hull.position.y = 0.28;
  hull.castShadow = true;
  group.add(hull);

  const gunwale = new THREE.Mesh(cachedGeo('boat_gunwale', () => new THREE.TorusGeometry(0.76, 0.08, 6, 12)), trimMat);
  gunwale.rotation.x = Math.PI / 2;
  gunwale.scale.set(0.95, 2.1, 1);
  gunwale.position.y = 0.48;
  group.add(gunwale);

  const bench = new THREE.Mesh(cachedGeo('boat_bench', () => new THREE.BoxGeometry(1.15, 0.08, 0.34)), trimMat);
  bench.position.set(0, 0.42, 0);
  group.add(bench);

  return group;
}

/**
 * Tall Coastal Beach Feather Flag Pennant (pooled).
 */
export function createBeachFlagMesh(colorHex = 0xf05d4e): THREE.Group {
  const group = new THREE.Group();
  const poleMat = cachedMat('bflag_pole', () =>
    new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.4 })
  );
  const flagMat = cachedMat(`bflag_${colorHex}`, () =>
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.65, side: THREE.DoubleSide })
  );

  const pole = new THREE.Mesh(cachedGeo('bflag_pole', () => new THREE.CylinderGeometry(0.03, 0.04, 3.4, 6)), poleMat);
  pole.position.y = 1.7;
  group.add(pole);

  const banner = new THREE.Mesh(cachedGeo('bflag_banner', () => new THREE.PlaneGeometry(0.72, 2.1)), flagMat);
  banner.position.set(0.36, 2.25, 0);
  group.add(banner);

  return group;
}

/**
 * Distant Sailboat bobbing out on the turquoise sea (pooled).
 */
export function createSailboatMesh(): THREE.Group {
  const group = new THREE.Group();
  const hullMat = cachedMat('sail_hull', () =>
    new THREE.MeshStandardMaterial({ color: 0xf8f6f0, roughness: 0.45 })
  );
  const sailRedMat = cachedMat('sail_red', () =>
    new THREE.MeshStandardMaterial({ color: 0xf26452, roughness: 0.7, side: THREE.DoubleSide })
  );
  const sailWhiteMat = cachedMat('sail_white', () =>
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide })
  );

  const hull = new THREE.Mesh(cachedGeo('sail_hull', () => new THREE.BoxGeometry(1.1, 0.45, 2.8)), hullMat);
  hull.position.y = 0.2;
  group.add(hull);

  const mast = new THREE.Mesh(cachedGeo('sail_mast', () => new THREE.CylinderGeometry(0.05, 0.06, 3.2, 6)), hullMat);
  mast.position.y = 1.8;
  group.add(mast);

  const mainSail = new THREE.Mesh(cachedGeo('sail_main', () => new THREE.ConeGeometry(1.0, 2.5, 3)), sailRedMat);
  mainSail.scale.set(0.15, 1, 1);
  mainSail.position.set(0, 1.9, 0.55);
  group.add(mainSail);

  const jibSail = new THREE.Mesh(cachedGeo('sail_jib', () => new THREE.ConeGeometry(0.75, 2.0, 3)), sailWhiteMat);
  jibSail.scale.set(0.15, 1, 1);
  jibSail.position.set(0, 1.65, -0.5);
  group.add(jibSail);

  return group;
}
