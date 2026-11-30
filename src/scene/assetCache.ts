import * as THREE from 'three';

/**
 * Shared GPU asset cache for repeating procedural chunk props & obstacles.
 * Eliminates per-chunk BufferGeometry, Material, and CanvasTexture allocations
 * so chunk streaming stays completely stutter-free with zero GPU memory growth.
 */
const geoCache = new Map<string, THREE.BufferGeometry>();
const matCache = new Map<string, THREE.Material>();
const texMatCache = new WeakMap<THREE.Texture, Map<string, THREE.Material>>();

let sharedBeachBallTexture: THREE.CanvasTexture | null = null;

export function cachedGeo<T extends THREE.BufferGeometry>(key: string, factory: () => T): T {
  const existing = geoCache.get(key);
  if (existing) return existing as T;
  const created = factory();
  geoCache.set(key, created);
  return created;
}

export function cachedMat<T extends THREE.Material>(key: string, factory: () => T): T {
  const existing = matCache.get(key);
  if (existing) return existing as T;
  const created = factory();
  matCache.set(key, created);
  return created;
}

export function cachedTexMat<T extends THREE.Material>(
  texture: THREE.Texture,
  key: string,
  factory: () => T
): T {
  let perTex = texMatCache.get(texture);
  if (!perTex) {
    perTex = new Map<string, THREE.Material>();
    texMatCache.set(texture, perTex);
  }
  const existing = perTex.get(key);
  if (existing) return existing as T;
  const created = factory();
  perTex.set(key, created);
  return created;
}

export function getSharedBeachBallTexture(): THREE.CanvasTexture {
  if (sharedBeachBallTexture) return sharedBeachBallTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const panels = ['#ff5a4f', '#ffffff', '#22b8cf', '#ffffff', '#ffd43b', '#ffffff'];
    const pw = canvas.width / panels.length;
    for (let i = 0; i < panels.length; i++) {
      ctx.fillStyle = panels[i];
      ctx.fillRect(i * pw, 0, pw + 1, canvas.height);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, 16);
    ctx.fillRect(0, canvas.height - 16, canvas.width, 16);
    ctx.strokeStyle = 'rgba(30, 45, 60, 0.18)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= panels.length; i++) {
      ctx.beginPath();
      ctx.moveTo(i * pw, 0);
      ctx.lineTo(i * pw, canvas.height);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  sharedBeachBallTexture = tex;
  return tex;
}
