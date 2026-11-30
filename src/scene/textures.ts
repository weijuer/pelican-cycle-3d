import * as THREE from 'three';

export interface ProceduralTextureSet {
  woodColor: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  sandColor: THREE.CanvasTexture;
  stripeColor: THREE.CanvasTexture;
  stripeBlueYellow: THREE.CanvasTexture;
  stripeMint: THREE.CanvasTexture;
  barricadeColor: THREE.CanvasTexture;
  rampColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  palmShadow: THREE.CanvasTexture;
  oceanColor: THREE.CanvasTexture;
  dispose: () => void;
}

function configureColorTex(tex: THREE.CanvasTexture, anisotropy: number, repeatX = 1, repeatY = 1) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeStripeTexture(colorA: string, colorB: string, aniso: number, stripes = 8): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const sw = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * sw, 0, sw, 256);
  }
  return configureColorTex(new THREE.CanvasTexture(c), aniso, 1, 1);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Warm honey-cedar boardwalk slats (crisp tonal variation + neat dark seams matching reference video)
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 512;
  woodCanvas.height = 512;
  const wCtx = woodCanvas.getContext('2d')!;
  const plankCount = 10;
  const plankH = woodCanvas.height / plankCount;
  const plankPalette = ['#d0a06c', '#c69560', '#d6a875', '#c18e59', '#cda06b'];

  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH;
    wCtx.fillStyle = plankPalette[i % plankPalette.length];
    wCtx.fillRect(0, y, woodCanvas.width, plankH);

    // Subtle sunlit wood grain streaks
    for (let g = 0; g < 16; g++) {
      wCtx.fillStyle = g % 2 === 0 ? 'rgba(104, 62, 26, 0.09)' : 'rgba(255, 240, 212, 0.13)';
      const gy = y + 3 + ((g * 7 + i * 11) % Math.max(4, Math.floor(plankH - 6)));
      wCtx.fillRect(0, gy, woodCanvas.width, 1.5);
    }

    // Crisp dark plank gap seam + bright sunlit top bevel
    wCtx.fillStyle = '#6f4826';
    wCtx.fillRect(0, y, woodCanvas.width, 3.2);
    wCtx.fillStyle = 'rgba(255, 247, 232, 0.32)';
    wCtx.fillRect(0, y + 3, woodCanvas.width, 2);

    // Small dark plank nail dots
    wCtx.fillStyle = 'rgba(78, 50, 26, 0.42)';
    wCtx.beginPath();
    wCtx.arc(24, y + plankH * 0.5, 2.8, 0, Math.PI * 2);
    wCtx.arc(woodCanvas.width - 24, y + plankH * 0.5, 2.8, 0, Math.PI * 2);
    wCtx.fill();
  }
  const woodColor = configureColorTex(new THREE.CanvasTexture(woodCanvas), aniso, 1, 1);

  // Wood bump map (linear space)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#d4d4d4';
  bCtx.fillRect(0, 0, 256, 256);
  const bPlankH = 256 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    bCtx.fillStyle = '#303030';
    bCtx.fillRect(0, i * bPlankH, 256, 2.5);
  }
  const woodBump = new THREE.CanvasTexture(bumpCanvas);
  woodBump.wrapS = THREE.RepeatWrapping;
  woodBump.wrapT = THREE.RepeatWrapping;
  woodBump.anisotropy = aniso;

  // 2. Warm sunlit tropical beach sand (bright creamy gold + subtle pebble/shell dots)
  const sandCanvas = document.createElement('canvas');
  sandCanvas.width = 256;
  sandCanvas.height = 256;
  const sCtx = sandCanvas.getContext('2d')!;
  sCtx.fillStyle = '#f4dfb2';
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 28; i++) {
    sCtx.strokeStyle = i % 2 === 0 ? 'rgba(218, 181, 120, 0.25)' : 'rgba(255, 249, 232, 0.34)';
    sCtx.lineWidth = 3;
    sCtx.beginPath();
    const y = (i / 28) * 256;
    sCtx.moveTo(0, y);
    sCtx.bezierCurveTo(85, y + 5, 170, y - 5, 256, y);
    sCtx.stroke();
  }
  // Tiny warm coastal sand speckles / shells
  for (let p = 0; p < 70; p++) {
    const px = (p * 53 + 17) % 256;
    const py = (p * 97 + 31) % 256;
    sCtx.fillStyle = p % 3 === 0 ? 'rgba(189, 146, 86, 0.28)' : 'rgba(255, 252, 240, 0.42)';
    sCtx.beginPath();
    sCtx.arc(px, py, 1.3 + (p % 2) * 0.7, 0, Math.PI * 2);
    sCtx.fill();
  }
  const sandColor = configureColorTex(new THREE.CanvasTexture(sandCanvas), aniso, 2, 2);

  // 3. Trio of cheerful coastal umbrella / awning stripe textures (matching video palette!)
  const stripeColor = makeStripeTexture('#ee5f4b', '#fff8ee', aniso, 8);
  const stripeBlueYellow = makeStripeTexture('#ffd95a', '#6d9cf2', aniso, 8);
  const stripeMint = makeStripeTexture('#45c7b5', '#fff9ef', aniso, 8);

  // 4. Diagonal coral-red & white warning barricade texture
  const barCanvas = document.createElement('canvas');
  barCanvas.width = 256;
  barCanvas.height = 128;
  const barCtx = barCanvas.getContext('2d')!;
  barCtx.fillStyle = '#fff9f0';
  barCtx.fillRect(0, 0, 256, 128);
  barCtx.fillStyle = '#e54d42';
  for (let x = -128; x < 384; x += 48) {
    barCtx.beginPath();
    barCtx.moveTo(x, 0);
    barCtx.lineTo(x + 24, 0);
    barCtx.lineTo(x - 16, 128);
    barCtx.lineTo(x - 40, 128);
    barCtx.closePath();
    barCtx.fill();
  }
  const barricadeColor = configureColorTex(new THREE.CanvasTexture(barCanvas), aniso, 1, 1);

  // 5. Boost ramp teal & sunny-gold chevron texture
  const rampCanvas = document.createElement('canvas');
  rampCanvas.width = 256;
  rampCanvas.height = 256;
  const rCtx = rampCanvas.getContext('2d')!;
  rCtx.fillStyle = '#12a3b8';
  rCtx.fillRect(0, 0, 256, 256);
  rCtx.strokeStyle = '#ffe259';
  rCtx.lineWidth = 22;
  rCtx.lineCap = 'round';
  rCtx.lineJoin = 'round';
  for (let y = 55; y <= 215; y += 72) {
    rCtx.beginPath();
    rCtx.moveTo(46, y + 36);
    rCtx.lineTo(128, y - 14);
    rCtx.lineTo(210, y + 36);
    rCtx.stroke();
  }
  const rampColor = configureColorTex(new THREE.CanvasTexture(rampCanvas), aniso, 1, 1);

  // 6. Soft radial contact shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(34, 48, 62, 0.48)');
  grad.addColorStop(0.6, 'rgba(34, 48, 62, 0.20)');
  grad.addColorStop(1, 'rgba(34, 48, 62, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.needsUpdate = true;

  // 7. Crisp star-shaped tropical Palm Frond Shadow (diorama sunlight feel even on software WebGL!)
  const psCanvas = document.createElement('canvas');
  psCanvas.width = 256;
  psCanvas.height = 256;
  const psCtx = psCanvas.getContext('2d')!;
  psCtx.translate(128, 128);
  psCtx.fillStyle = 'rgba(76, 56, 32, 0.28)';
  for (let i = 0; i < 7; i++) {
    psCtx.save();
    psCtx.rotate((i / 7) * Math.PI * 2 + 0.18);
    psCtx.beginPath();
    psCtx.moveTo(0, 0);
    psCtx.quadraticCurveTo(22, 42, 4, 112);
    psCtx.quadraticCurveTo(-18, 44, 0, 0);
    psCtx.fill();
    psCtx.restore();
  }
  const palmShadow = new THREE.CanvasTexture(psCanvas);
  palmShadow.needsUpdate = true;

  // 8. Luminous turquoise-teal coastal ocean with gentle sunlit sparkles
  const ocCanvas = document.createElement('canvas');
  ocCanvas.width = 512;
  ocCanvas.height = 512;
  const oCtx = ocCanvas.getContext('2d')!;
  const oGrad = oCtx.createLinearGradient(0, 0, 512, 512);
  oGrad.addColorStop(0, '#0a8fae');
  oGrad.addColorStop(0.5, '#13acc2');
  oGrad.addColorStop(1, '#0882a0');
  oCtx.fillStyle = oGrad;
  oCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 58; i++) {
    const x = (i * 97 + 23) % 512;
    const y = (i * 151 + 41) % 512;
    oCtx.fillStyle = i % 3 === 0 ? 'rgba(235, 253, 255, 0.34)' : 'rgba(112, 232, 240, 0.24)';
    oCtx.beginPath();
    oCtx.ellipse(x, y, 22 + (i % 14), 3.4, 0.08, 0, Math.PI * 2);
    oCtx.fill();
  }
  const oceanColor = configureColorTex(new THREE.CanvasTexture(ocCanvas), aniso, 22, 22);

  return {
    woodColor,
    woodBump,
    sandColor,
    stripeColor,
    stripeBlueYellow,
    stripeMint,
    barricadeColor,
    rampColor,
    contactShadow,
    palmShadow,
    oceanColor,
    dispose: () => {
      woodColor.dispose();
      woodBump.dispose();
      sandColor.dispose();
      stripeColor.dispose();
      stripeBlueYellow.dispose();
      stripeMint.dispose();
      barricadeColor.dispose();
      rampColor.dispose();
      contactShadow.dispose();
      palmShadow.dispose();
      oceanColor.dispose();
    },
  };
}
