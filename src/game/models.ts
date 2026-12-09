import * as THREE from 'three';
import { CharacterConfig, PowerUpType } from '../types/game';
import { ProceduralTextureSet } from './textures';

export interface RunnerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  backpack: THREE.Group;
  hoverboard: THREE.Group;
  shieldShell: THREE.Mesh;
  abilityRing: THREE.Mesh;
  jetFlames: THREE.Mesh[];
  contactShadow: THREE.Mesh;
  materials: THREE.Material[];
  bodyMaterials: THREE.MeshStandardMaterial[];
}

export interface RunnerAnimState {
  mode: 'menu' | 'run' | 'jump' | 'slide' | 'jetpack' | 'hoverboard' | 'crash';
  runCycle: number;
  laneLean: number; // -1 to 1
  heightOffset: number; // Y above ground/train
  abilityActive: boolean;
  shieldActive: boolean;
  ghostMode: boolean;
}

export function createRunnerCharacter(
  config: CharacterConfig,
  textures: ProceduralTextureSet
): RunnerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const materials: THREE.Material[] = [];
  const bodyMaterials: THREE.MeshStandardMaterial[] = [];

  const primaryMat = new THREE.MeshStandardMaterial({
    color: config.primaryColor,
    roughness: 0.42,
    metalness: 0.18,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: config.secondaryColor,
    roughness: 0.72,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    emissive: config.accentColor,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.65,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: config.skinTone,
    roughness: 0.68,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: config.hairColor,
    roughness: 0.8,
    metalness: 0.05,
  });
  const shoeSoleMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.45,
    metalness: 0.1,
  });

  materials.push(primaryMat, secondaryMat, accentMat, skinMat, hairMat, shoeSoleMat);
  bodyMaterials.push(primaryMat, secondaryMat, accentMat, skinMat, hairMat, shoeSoleMat);

  // Torso (centered around y = 1.08)
  const torso = new THREE.Group();
  torso.position.set(0, 1.08, 0);
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.28), primaryMat);
  chest.castShadow = true;
  torso.add(chest);

  const jacketTrim = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.3), secondaryMat);
  jacketTrim.position.set(0, -0.22, 0);
  torso.add(jacketTrim);

  const chestCore = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.04), accentMat);
  chestCore.position.set(0, 0.06, -0.15);
  torso.add(chestCore);

  // Character-specific shoulders / collar
  if (config.id === 'rex') {
    const padGeo = new THREE.BoxGeometry(0.22, 0.18, 0.34);
    const leftPad = new THREE.Mesh(padGeo, accentMat);
    leftPad.position.set(-0.34, 0.2, 0);
    leftPad.castShadow = true;
    const rightPad = new THREE.Mesh(padGeo, accentMat);
    rightPad.position.set(0.34, 0.2, 0);
    rightPad.castShadow = true;
    torso.add(leftPad, rightPad);
  } else {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.12, 12), secondaryMat);
    collar.position.set(0, 0.3, 0);
    torso.add(collar);
  }

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.45, 0);
  torso.add(head);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), skinMat);
  cranium.castShadow = true;
  head.add(cranium);

  // Hair / Cap / Helmet
  if (config.id === 'kai') {
    // Sleek courier cap + cyan visor
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.14, 0.38), primaryMat);
    cap.position.set(0, 0.14, 0.01);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.18), accentMat);
    brim.position.set(0, 0.09, -0.22);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.06), accentMat);
    visor.position.set(0, 0.02, -0.17);
    head.add(cap, brim, visor);
  } else if (config.id === 'nova') {
    // Aero helmet + golden crest + visor
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.38), secondaryMat);
    helm.position.set(0, 0.11, 0.01);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.34), accentMat);
    crest.position.set(0, 0.24, 0.04);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.06), accentMat);
    visor.position.set(0, 0.02, -0.17);
    head.add(helm, crest, visor);
  } else if (config.id === 'rex') {
    // Tactical cyber-visor + reinforced brow
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.36), hairMat);
    hair.position.set(0, 0.16, 0.01);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.08), accentMat);
    visor.position.set(0, 0.03, -0.16);
    head.add(hair, visor);
  } else {
    // Sora: Neon beanie + headphones + cyber mask
    const beanie = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.18, 0.38), primaryMat);
    beanie.position.set(0, 0.14, 0.02);
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 0.06), secondaryMat);
    mask.position.set(0, -0.09, -0.16);
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.05), accentMat);
    eyes.position.set(0, 0.02, -0.16);
    head.add(beanie, mask, eyes);
  }

  // Backpack / Ability Rig
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.02, 0.2);
  torso.add(backpack);

  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.16), secondaryMat);
  packBody.castShadow = true;
  backpack.add(packBody);

  const packGlow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.05), accentMat);
  packGlow.position.set(0, 0.02, 0.08);
  backpack.add(packGlow);

  const jetFlames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: config.id === 'nova' ? '#fbbf24' : '#38bdf8',
    transparent: true,
    opacity: 0.88,
  });
  materials.push(flameMat);

  [-0.11, 0.11].forEach((tx) => {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.18, 10), secondaryMat);
    nozzle.position.set(tx, -0.18, 0.04);
    backpack.add(nozzle);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.46, 10), flameMat);
    flame.rotation.x = Math.PI;
    flame.position.set(tx, -0.44, 0.04);
    flame.visible = false;
    backpack.add(flame);
    jetFlames.push(flame);
  });

  if (config.id === 'nova') {
    // Wing fins on Nova's aero pack
    const wingGeo = new THREE.BoxGeometry(0.36, 0.12, 0.04);
    const lw = new THREE.Mesh(wingGeo, accentMat);
    lw.position.set(-0.28, 0.12, 0.04);
    lw.rotation.z = 0.35;
    const rw = new THREE.Mesh(wingGeo, accentMat);
    rw.position.set(0.28, 0.12, 0.04);
    rw.rotation.z = -0.35;
    backpack.add(lw, rw);
  }

  // Arms (pivoted at shoulders)
  function buildArm(side: number): THREE.Group {
    const arm = new THREE.Group();
    arm.position.set(side * 0.34, 0.22, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.32, 0.16), primaryMat);
    sleeve.position.set(0, -0.14, 0);
    sleeve.castShadow = true;
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.24, 0.14), skinMat);
    forearm.position.set(0, -0.38, 0);
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.15), accentMat);
    glove.position.set(0, -0.5, 0);
    arm.add(sleeve, forearm, glove);
    return arm;
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  torso.add(leftArm, rightArm);

  // Legs (pivoted at hips, y = 0.78)
  function buildLeg(side: number): THREE.Group {
    const leg = new THREE.Group();
    leg.position.set(side * 0.14, 0.78, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.38, 0.2), secondaryMat);
    thigh.position.set(0, -0.18, 0);
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.3, 0.18), secondaryMat);
    shin.position.set(0, -0.48, 0);
    shin.castShadow = true;
    const sneaker = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.13, 0.29), primaryMat);
    sneaker.position.set(0, -0.68, -0.04);
    sneaker.castShadow = true;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.3), shoeSoleMat);
    sole.position.set(0, -0.75, -0.04);
    leg.add(thigh, shin, sneaker, sole);
    return leg;
  }

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Hoverboard (grounded below sneakers when active)
  const hoverboard = new THREE.Group();
  hoverboard.position.set(0, 0.16, 0);
  hoverboard.visible = false;
  root.add(hoverboard);

  const deckShape = new THREE.BoxGeometry(0.48, 0.07, 1.55);
  const deck = new THREE.Mesh(deckShape, accentMat);
  deck.castShadow = true;
  const deckCore = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.085, 1.15), secondaryMat);
  const thrusterGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.04, 1.25),
    new THREE.MeshBasicMaterial({ color: '#38bdf8' })
  );
  thrusterGlow.position.set(0, -0.045, 0);
  hoverboard.add(deck, deckCore, thrusterGlow);

  // Kinetic Shield Sphere
  const shieldMat = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    emissive: config.accentColor,
    emissiveIntensity: 0.6,
    transparent: true,
    opacity: 0.26,
    roughness: 0.1,
    metalness: 0.4,
    wireframe: false,
    depthWrite: false,
  });
  materials.push(shieldMat);
  const shieldShell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1), shieldMat);
  shieldShell.position.set(0, 0.98, 0);
  shieldShell.visible = false;
  root.add(shieldShell);

  // Ability ground aura ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: config.accentColor,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  materials.push(ringMat);
  const abilityRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.82, 28), ringMat);
  abilityRing.rotation.x = -Math.PI / 2;
  abilityRing.position.set(0, 0.06, 0);
  abilityRing.visible = false;
  root.add(abilityRing);

  // Ground contact shadow
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  materials.push(shadowMat);
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.03, 0);
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    backpack,
    hoverboard,
    shieldShell,
    abilityRing,
    jetFlames,
    contactShadow,
    materials,
    bodyMaterials,
  };
}

export function animateRunnerRig(
  rig: RunnerRig,
  state: RunnerAnimState,
  time: number
): void {
  const {
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    hoverboard,
    shieldShell,
    abilityRing,
    jetFlames,
    contactShadow,
    bodyMaterials,
  } = rig;

  // Ghost phase transparency
  const targetOpacity = state.ghostMode ? 0.45 : 1.0;
  for (let i = 0; i < bodyMaterials.length; i++) {
    const m = bodyMaterials[i];
    const shouldBeTransparent = state.ghostMode;
    if (m.transparent !== shouldBeTransparent) {
      m.transparent = shouldBeTransparent;
      m.needsUpdate = true;
    }
    m.opacity = targetOpacity;
  }

  shieldShell.visible = state.shieldActive;
  if (state.shieldActive) {
    shieldShell.rotation.y = time * 1.4;
    const pulse = 1 + Math.sin(time * 5) * 0.035;
    shieldShell.scale.setScalar(pulse);
  }

  abilityRing.visible = state.abilityActive;
  if (state.abilityActive) {
    abilityRing.rotation.z = time * 4.5;
    const ringScale = 1 + Math.sin(time * 8) * 0.12;
    abilityRing.scale.setScalar(ringScale);
  }

  const showFlames = state.mode === 'jetpack' || state.abilityActive;
  for (let i = 0; i < jetFlames.length; i++) {
    jetFlames[i].visible = showFlames;
    if (showFlames) {
      jetFlames[i].scale.y = 0.8 + Math.sin(time * 28 + i) * 0.28;
    }
  }

  hoverboard.visible = state.mode === 'hoverboard';

  // Contact shadow shrinks slightly as player rises in height
  const shadowScale = THREE.MathUtils.clamp(1 - state.heightOffset * 0.12, 0.35, 1);
  contactShadow.scale.setScalar(shadowScale);
  (contactShadow.material as THREE.MeshBasicMaterial).opacity =
    THREE.MathUtils.clamp(0.65 - state.heightOffset * 0.1, 0.15, 0.65);

  // Reset base transforms
  bodyPivot.position.set(0, 0, 0);
  bodyPivot.rotation.set(0, 0, 0);
  torso.position.set(0, 1.08, 0);
  torso.rotation.set(0, 0, 0);
  head.rotation.set(0, 0, 0);
  leftLeg.position.set(-0.14, 0.78, 0);
  rightLeg.position.set(0.14, 0.78, 0);
  leftLeg.rotation.set(0, 0, 0);
  rightLeg.rotation.set(0, 0, 0);
  leftArm.rotation.set(0, 0, 0);
  rightArm.rotation.set(0, 0, 0);

  if (state.mode === 'menu') {
    const breath = Math.sin(time * 2.4) * 0.025;
    torso.position.y = 1.08 + breath;
    leftArm.rotation.z = 0.12;
    rightArm.rotation.z = -0.12;
    leftArm.rotation.x = Math.sin(time * 2.4) * 0.05;
    rightArm.rotation.x = -Math.sin(time * 2.4) * 0.05;
    head.rotation.y = Math.sin(time * 1.1) * 0.15;
    return;
  }

  // Lean into lane change
  bodyPivot.rotation.z = -state.laneLean * 0.24;

  if (state.mode === 'hoverboard') {
    bodyPivot.position.y = 0.16 + Math.sin(time * 6) * 0.035;
    bodyPivot.rotation.y = 0.42; // Sideways boarder stance
    torso.rotation.x = 0.14;
    leftArm.rotation.z = 0.55;
    rightArm.rotation.z = -0.55;
    leftLeg.rotation.x = 0.18;
    rightLeg.rotation.x = -0.18;
    hoverboard.rotation.z = -state.laneLean * 0.28;
    hoverboard.position.y = 0.14 + Math.sin(time * 6) * 0.035;
    return;
  }

  if (state.mode === 'jetpack') {
    torso.rotation.x = 0.35;
    leftArm.rotation.x = -0.45;
    rightArm.rotation.x = -0.45;
    leftLeg.rotation.x = -0.25 + Math.sin(time * 10) * 0.12;
    rightLeg.rotation.x = -0.35 - Math.sin(time * 10) * 0.12;
    return;
  }

  if (state.mode === 'slide') {
    bodyPivot.position.y = -0.42;
    torso.rotation.x = -0.82;
    head.rotation.x = 0.55;
    leftLeg.rotation.x = 1.15;
    rightLeg.rotation.x = 0.85;
    leftArm.rotation.x = 0.55;
    rightArm.rotation.x = 0.55;
    return;
  }

  if (state.mode === 'jump') {
    torso.rotation.x = 0.2;
    leftLeg.rotation.x = -0.65;
    rightLeg.rotation.x = 0.42;
    leftArm.rotation.x = -0.95;
    rightArm.rotation.x = 0.45;
    return;
  }

  if (state.mode === 'crash') {
    bodyPivot.position.y = 0.1;
    bodyPivot.rotation.x = -0.75;
    leftArm.rotation.z = 0.8;
    rightArm.rotation.z = -0.8;
    return;
  }

  // Standard high-energy Sprint Cycle
  const s = state.runCycle;
  const swing = Math.sin(s);
  const bob = Math.abs(Math.cos(s)) * 0.08;
  bodyPivot.position.y = bob;
  torso.rotation.x = 0.2;
  torso.rotation.y = swing * 0.1;
  leftLeg.rotation.x = swing * 1.05;
  rightLeg.rotation.x = -swing * 1.05;
  leftArm.rotation.x = -swing * 0.95;
  rightArm.rotation.x = swing * 0.95;
  leftArm.rotation.z = 0.14;
  rightArm.rotation.z = -0.14;
}

export function createChaserGuard(): THREE.Group {
  const group = new THREE.Group();
  const navyMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.6 });
  const badgeMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    metalness: 0.8,
    roughness: 0.2,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#e2a882', roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.72, 0.36), navyMat);
  body.position.y = 1.05;
  body.castShadow = true;

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), skinMat);
  head.position.y = 1.6;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.42), navyMat);
  cap.position.set(0, 1.78, -0.02);
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.04), badgeMat);
  badge.position.set(0.14, 1.18, -0.19);

  const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, 0.22), navyMat);
  lLeg.position.set(-0.16, 0.34, 0);
  const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, 0.22), navyMat);
  rLeg.position.set(0.16, 0.34, 0);

  group.add(body, head, cap, badge, lLeg, rLeg);
  return group;
}

export function createTrainCarGroup(
  textures: ProceduralTextureSet,
  themeIndex: number,
  hasRamp: boolean
): THREE.Group {
  const group = new THREE.Group();
  const sideTex = textures.trainSides[themeIndex % textures.trainSides.length];
  const frontTex = textures.trainFronts[themeIndex % textures.trainFronts.length];

  const width = 2.65;
  const height = 3.2;
  const length = 13.0;

  const sideMat = new THREE.MeshStandardMaterial({
    map: sideTex,
    roughness: 0.32,
    metalness: 0.48,
  });
  const frontMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    roughness: 0.28,
    metalness: 0.42,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.38,
    metalness: 0.62,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.72,
    metalness: 0.35,
  });

  // BoxGeometry material order: +X, -X, +Y, -Y, +Z, -Z
  const hullGeo = new THREE.BoxGeometry(width, height - 0.32, length);
  const hull = new THREE.Mesh(hullGeo, [
    sideMat,
    sideMat,
    roofMat,
    darkMetalMat,
    frontMat,
    frontMat,
  ]);
  hull.position.set(0, (height - 0.32) / 2 + 0.32, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Beveled roof cap (walkable surface at y = 3.32)
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, 0.16, length - 0.3), roofMat);
  roofCap.position.set(0, height + 0.04, 0);
  roofCap.receiveShadow = true;
  group.add(roofCap);

  // Bogie chassis & steel wheels underneath
  [-4.2, 4.2].forEach((bz) => {
    const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.38, 2.4), darkMetalMat);
    bogie.position.set(0, 0.2, bz);
    group.add(bogie);
  });

  // Glowing twin headlights facing the player (+Z)
  const headlightMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  [-0.78, 0.78].forEach((hx) => {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 14), headlightMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(hx, 1.32, length / 2 + 0.02);
    group.add(lamp);
  });

  // Optional Boarding Ramp on +Z front end so player can run onto the train roof
  if (hasRamp) {
    const rampLen = 6.2;
    const rampHeight = height + 0.12;
    const hyp = Math.sqrt(rampLen * rampLen + rampHeight * rampHeight);
    const angle = Math.atan2(rampHeight, rampLen);

    const rampMat = new THREE.MeshStandardMaterial({
      map: textures.barrierHigh,
      roughness: 0.45,
      metalness: 0.35,
    });
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(width - 0.15, 0.24, hyp), rampMat);
    ramp.position.set(0, rampHeight / 2 - 0.04, length / 2 + rampLen / 2 - 0.1);
    ramp.rotation.x = angle;
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    group.add(ramp);
  }

  return group;
}

export function createBarrierGroup(
  kind: 'low' | 'high' | 'wall',
  textures: ProceduralTextureSet
): THREE.Group {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#475569',
    roughness: 0.45,
    metalness: 0.75,
  });

  if (kind === 'low') {
    const boardMat = new THREE.MeshStandardMaterial({
      map: textures.barrierLow,
      roughness: 0.4,
      metalness: 0.2,
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.68, 0.26), boardMat);
    beam.position.set(0, 0.72, 0);
    beam.castShadow = true;
    group.add(beam);

    [-1.05, 1.05].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.22), steelMat);
      leg.position.set(lx, 0.45, 0);
      leg.castShadow = true;
      group.add(leg);
    });
  } else if (kind === 'high') {
    // Slide-under overhead gate
    const boardMat = new THREE.MeshStandardMaterial({
      map: textures.barrierHigh,
      roughness: 0.35,
      metalness: 0.25,
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.98, 0.32), boardMat);
    beam.position.set(0, 1.85, 0);
    beam.castShadow = true;
    group.add(beam);

    [-1.24, 1.24].forEach((px) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 0.28), steelMat);
      post.position.set(px, 1.2, 0);
      post.castShadow = true;
      group.add(post);
    });
  } else {
    // Full-height lane block
    const wallMat = new THREE.MeshStandardMaterial({
      map: textures.barrierLow,
      roughness: 0.5,
      metalness: 0.2,
    });
    const block = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.35, 0.5), wallMat);
    block.position.set(0, 1.18, 0);
    block.castShadow = true;
    group.add(block);
  }

  return group;
}

export function createCoinMesh(sharedGeo: THREE.BufferGeometry, sharedMat: THREE.Material): THREE.Mesh {
  const coin = new THREE.Mesh(sharedGeo, sharedMat);
  coin.rotation.x = Math.PI / 2;
  return coin;
}

export function createPowerUpGroup(type: PowerUpType): THREE.Group {
  const group = new THREE.Group();
  const colors: Record<PowerUpType, string> = {
    magnet: '#ef4444',
    jetpack: '#f59e0b',
    multiplier: '#38bdf8',
    sneakers: '#10b981',
  };
  const col = colors[type];

  const orbMat = new THREE.MeshStandardMaterial({
    color: col,
    emissive: col,
    emissiveIntensity: 0.7,
    roughness: 0.18,
    metalness: 0.65,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: col,
    emissiveIntensity: 0.4,
    roughness: 0.2,
    metalness: 0.8,
  });

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), orbMat);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 10, 24), ringMat);
  halo.rotation.x = Math.PI / 3;
  group.add(core, halo);
  return group;
}
