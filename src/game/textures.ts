import * as THREE from 'three';

export interface TrainLiveryTheme {
  body: string;
  stripe: string;
  trim: string;
  label: string;
}

export const TRAIN_THEMES: TrainLiveryTheme[] = [
  { body: '#1e3a8a', stripe: '#38bdf8', trim: '#e2e8f0', label: 'METRO EXPRESS' },
  { body: '#991b1b', stripe: '#fbbf24', trim: '#f1f5f9', label: 'RED LINE' },
  { body: '#0f766e', stripe: '#5eead4', trim: '#cbd5e1', label: 'HARBOR RAPID' },
  { body: '#374151', stripe: '#f97316', trim: '#e5e7eb', label: 'CITY CARGO' },
];

export interface ProceduralTextureSet {
  trackBed: THREE.CanvasTexture;
  wall: THREE.CanvasTexture;
  barrierLow: THREE.CanvasTexture;
  barrierHigh: THREE.CanvasTexture;
  buildingFacades: THREE.CanvasTexture[];
  trainSides: THREE.CanvasTexture[];
  trainFronts: THREE.CanvasTexture[];
  contactShadow: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function createTrackBedCanvas(): HTMLCanvasElement {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base gravel ballast
  ctx.fillStyle = '#1b202c';
  ctx.fillRect(0, 0, w, h);

  // Subtle ballast stones noise
  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % w;
    const y = (i * 197 + (i % 13) * 29) % h;
    const shade = 26 + (i % 24);
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 11})`;
    ctx.fillRect(x, y, 3, 3);
  }

  // 3 lanes: centers at 1/6, 3/6, 5/6
  const laneCenters = [w / 6, w / 2, (w * 5) / 6];
  const sleeperCount = 16;
  const sleeperStep = h / sleeperCount;

  // Gravel mound shadows under each track
  laneCenters.forEach((cx) => {
    const grad = ctx.createLinearGradient(cx - 125, 0, cx + 125, 0);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
    grad.addColorStop(0.2, 'rgba(30, 41, 59, 0.72)');
    grad.addColorStop(0.5, 'rgba(42, 51, 68, 0.85)');
    grad.addColorStop(0.8, 'rgba(30, 41, 59, 0.72)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 125, 0, 250, h);
  });

  // Concrete & timber railway sleepers
  laneCenters.forEach((cx) => {
    for (let s = 0; s < sleeperCount; s++) {
      const y = s * sleeperStep + 8;
      ctx.fillStyle = '#2d2926';
      ctx.fillRect(cx - 98, y, 196, 22);
      ctx.fillStyle = '#3f3833';
      ctx.fillRect(cx - 96, y + 2, 192, 6);
      // Rail tie plates
      ctx.fillStyle = '#475569';
      ctx.fillRect(cx - 66, y + 2, 22, 18);
      ctx.fillRect(cx + 44, y + 2, 22, 18);
    }
  });

  // Polished steel rails
  laneCenters.forEach((cx) => {
    [-55, 55].forEach((offset) => {
      const rx = cx + offset;
      ctx.fillStyle = '#334155';
      ctx.fillRect(rx - 8, 0, 16, h);
      const steelGrad = ctx.createLinearGradient(rx - 5, 0, rx + 5, 0);
      steelGrad.addColorStop(0, '#64748b');
      steelGrad.addColorStop(0.45, '#e2e8f0');
      steelGrad.addColorStop(0.65, '#f8fafc');
      steelGrad.addColorStop(1, '#475569');
      ctx.fillStyle = steelGrad;
      ctx.fillRect(rx - 5, 0, 10, h);
    });
  });

  // Crisp lane separator safety stripes
  [w / 3, (w * 2) / 3].forEach((dx) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(dx - 8, 0, 16, h);
    ctx.fillStyle = '#f59e0b';
    for (let y = 0; y < h; y += 64) {
      ctx.fillRect(dx - 2, y + 8, 4, 34);
    }
  });

  // Outer platform curb edge
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(6, 0, 10, h);
  ctx.fillRect(w - 16, 0, 10, h);

  return canvas;
}

function createWallCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 512, 512);

  // Concrete panels
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * 128;
      const y = row * 128;
      ctx.fillStyle = (row + col) % 2 === 0 ? '#243247' : '#1f2b3d';
      ctx.fillRect(x + 3, y + 3, 122, 122);
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(x + 3, y + 3, 122, 5);
    }
  }

  // Safety stripe along lower retaining wall
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 420, 512, 34);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 426, 512, 6);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 440, 512, 6);

  return canvas;
}

function createBarrierCanvas(isHigh: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isHigh ? '#0f172a' : '#1e293b';
  ctx.fillRect(0, 0, 512, 256);

  // Diagonal high-contrast hazard stripes
  ctx.save();
  ctx.beginPath();
  ctx.rect(16, 20, 480, 216);
  ctx.clip();

  const stripeColor = isHigh ? '#f59e0b' : '#ef4444';
  const altColor = '#f8fafc';
  for (let x = -256; x < 768; x += 64) {
    ctx.fillStyle = stripeColor;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 192, 256);
    ctx.lineTo(x + 160, 256);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = altColor;
    ctx.beginPath();
    ctx.moveTo(x + 32, 0);
    ctx.lineTo(x + 64, 0);
    ctx.lineTo(x + 224, 256);
    ctx.lineTo(x + 192, 256);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Metallic frame border
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 494, 238);

  return canvas;
}

function createTrainSideCanvas(theme: TrainLiveryTheme): HTMLCanvasElement {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Brushed metallic upper body
  const bodyGrad = ctx.createLinearGradient(0, 0, 0, h);
  bodyGrad.addColorStop(0, '#cbd5e1');
  bodyGrad.addColorStop(0.18, '#e2e8f0');
  bodyGrad.addColorStop(0.24, theme.body);
  bodyGrad.addColorStop(0.86, theme.body);
  bodyGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, w, h);

  // Signature racing stripe
  ctx.fillStyle = theme.stripe;
  ctx.fillRect(0, 290, w, 34);
  ctx.fillStyle = theme.trim;
  ctx.fillRect(0, 282, w, 8);
  ctx.fillRect(0, 324, w, 6);

  // Doors & Windows
  const doorPositions = [150, 480, 810];
  doorPositions.forEach((dx) => {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(dx, 118, 92, 346);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.strokeRect(dx + 2, 120, 88, 342);
    // Door seam
    ctx.beginPath();
    ctx.moveTo(dx + 46, 120);
    ctx.lineTo(dx + 46, 462);
    ctx.stroke();
    // Door windows
    ctx.fillStyle = '#090d16';
    ctx.fillRect(dx + 10, 140, 28, 118);
    ctx.fillRect(dx + 54, 140, 28, 118);
  });

  // Passenger windows with tinted sky reflection
  const winPositions = [42, 276, 376, 606, 706, 932];
  winPositions.forEach((wx) => {
    const winW = wx === 42 || wx === 932 ? 68 : 76;
    ctx.fillStyle = '#090d16';
    ctx.fillRect(wx, 134, winW, 114);
    const refGrad = ctx.createLinearGradient(wx, 134, wx + winW, 248);
    refGrad.addColorStop(0, 'rgba(148, 197, 255, 0.28)');
    refGrad.addColorStop(0.5, 'rgba(148, 197, 255, 0.05)');
    refGrad.addColorStop(1, 'rgba(255, 255, 255, 0.16)');
    ctx.fillStyle = refGrad;
    ctx.fillRect(wx + 4, 138, winW - 8, 106);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.strokeRect(wx, 134, winW, 114);
  });

  // Transit label
  ctx.fillStyle = theme.trim;
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(theme.label, 276, 392);

  // Under-skirt panel seams
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 442, w, 70);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  for (let x = 0; x < w; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 442);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  return canvas;
}

function createTrainFrontCanvas(theme: TrainLiveryTheme): HTMLCanvasElement {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = theme.body;
  ctx.fillRect(0, 0, s, s);

  // Metallic upper brow
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, s, 82);

  // Destination board LED
  ctx.fillStyle = '#020617';
  ctx.fillRect(110, 24, 292, 42);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(theme.label, s / 2, 53);

  // Wide panoramic front windshield
  ctx.fillStyle = '#070b14';
  ctx.fillRect(54, 106, 404, 158);
  const glassGrad = ctx.createLinearGradient(54, 106, 458, 264);
  glassGrad.addColorStop(0, 'rgba(186, 230, 253, 0.35)');
  glassGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.08)');
  glassGrad.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(62, 114, 388, 142);
  // Center windshield mullion
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(s / 2 - 8, 106, 16, 158);

  // Accent stripe across nose
  ctx.fillStyle = theme.stripe;
  ctx.fillRect(0, 290, s, 32);

  // Hazard chevrons on front bumper
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 412, s, 100);
  for (let x = 24; x < s - 24; x += 48) {
    ctx.fillStyle = (x / 48) % 2 === 0 ? '#f59e0b' : '#1e293b';
    ctx.fillRect(x, 428, 36, 52);
  }

  return canvas;
}

function createBuildingFacadeCanvas(accentHex: string): HTMLCanvasElement {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, s, s);

  const cols = 8;
  const rows = 14;
  const cw = s / cols;
  const rh = s / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = ((r * 7 + c * 13) % 5) !== 0;
      const warm = ((r * 3 + c * 5) % 3) === 0;
      ctx.fillStyle = lit
        ? warm
          ? 'rgba(253, 224, 140, 0.78)'
          : accentHex
        : 'rgba(30, 41, 59, 0.85)';
      ctx.fillRect(c * cw + 8, r * rh + 6, cw - 16, rh - 12);
    }
  }

  return canvas;
}

function createContactShadowCanvas(): HTMLCanvasElement {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(s / 2, s / 2, 10, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.32)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  return canvas;
}

function createGlowSpriteCanvas(): HTMLCanvasElement {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.65)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  return canvas;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const allTextures: THREE.Texture[] = [];

  const trackBed = finalizeColorTexture(createTrackBedCanvas(), maxAnisotropy, 1, 2);
  const wall = finalizeColorTexture(createWallCanvas(), maxAnisotropy, 4, 1);
  const barrierLow = finalizeColorTexture(createBarrierCanvas(false), maxAnisotropy);
  const barrierHigh = finalizeColorTexture(createBarrierCanvas(true), maxAnisotropy);

  const buildingFacades = [
    finalizeColorTexture(createBuildingFacadeCanvas('rgba(148, 210, 255, 0.55)'), maxAnisotropy),
    finalizeColorTexture(createBuildingFacadeCanvas('rgba(251, 191, 36, 0.52)'), maxAnisotropy),
    finalizeColorTexture(createBuildingFacadeCanvas('rgba(167, 139, 250, 0.45)'), maxAnisotropy),
  ];

  const trainSides = TRAIN_THEMES.map((t) =>
    finalizeColorTexture(createTrainSideCanvas(t), maxAnisotropy)
  );
  const trainFronts = TRAIN_THEMES.map((t) =>
    finalizeColorTexture(createTrainFrontCanvas(t), maxAnisotropy)
  );

  const contactShadow = new THREE.CanvasTexture(createContactShadowCanvas());
  contactShadow.needsUpdate = true;

  const glowSprite = new THREE.CanvasTexture(createGlowSpriteCanvas());
  glowSprite.colorSpace = THREE.SRGBColorSpace;
  glowSprite.needsUpdate = true;

  allTextures.push(
    trackBed,
    wall,
    barrierLow,
    barrierHigh,
    ...buildingFacades,
    ...trainSides,
    ...trainFronts,
    contactShadow,
    glowSprite
  );

  return {
    trackBed,
    wall,
    barrierLow,
    barrierHigh,
    buildingFacades,
    trainSides,
    trainFronts,
    contactShadow,
    glowSprite,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
