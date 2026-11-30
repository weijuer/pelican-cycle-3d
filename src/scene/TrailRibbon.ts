import * as THREE from 'three';

/**
 * Zero-GC dynamic 3D Cycling Trajectory Ribbon laid just above the wooden boardwalk
 * behind a rider's rear wheel. Displays the rider's real-time path in 3D space!
 */
export class TrailRibbon3D {
  public readonly mesh: THREE.Mesh;
  private readonly maxPoints: number;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshBasicMaterial;
  private readonly baseColor: THREE.Color;
  private readonly boostColor: THREE.Color;
  private readonly tmpColor = new THREE.Color();

  constructor(colorHex: string, maxPoints = 90) {
    this.maxPoints = maxPoints;
    this.baseColor = new THREE.Color(colorHex);
    this.boostColor = new THREE.Color('#fde047');

    const vertexCount = maxPoints * 2;
    this.positions = new Float32Array(vertexCount * 3);
    this.colors = new Float32Array(vertexCount * 3);

    const indices: number[] = [];
    for (let i = 0; i < maxPoints - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setIndex(indices);
    this.geometry.setDrawRange(0, 0);

    this.material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }

  public setColor(hex: string) {
    this.baseColor.set(hex);
  }

  /**
   * Rebuild the ribbon triangle strip in-place from the rider's recent trajectory points.
   * Coordinates follow Three.js scene convention: sceneZ = -point.z, sceneX = point.x.
   */
  public updateFromPoints(
    points: ReadonlyArray<{ x: number; z: number; y?: number; speed: number }>,
    getDeckY: (z: number) => number
  ) {
    const total = points.length;
    if (total < 2) {
      this.geometry.setDrawRange(0, 0);
      return;
    }

    const startIdx = Math.max(0, total - this.maxPoints);
    const count = total - startIdx;

    for (let i = 0; i < count; i++) {
      const pt = points[startIdx + i];
      const nextPt = points[Math.min(total - 1, startIdx + i + 1)];
      const prevPt = points[Math.max(0, startIdx + i - 1)];

      const t = i / Math.max(1, count - 1); // 0 = oldest tail, 1 = right behind tire
      const dx = nextPt.x - prevPt.x;
      const dz = -(nextPt.z - prevPt.z); // scene Z is negative forward
      const len = Math.hypot(dx, dz) || 1;
      // Perpendicular unit vector in XZ plane
      const nx = -dz / len;
      const nz = dx / len;

      const halfWidth = 0.06 + t * 0.24;
      const sceneX = pt.x;
      const sceneZ = -pt.z;
      const sceneY = getDeckY(pt.z) + (pt.y ?? 0) * 0.15 + 0.055;

      const vIdx = i * 2;
      const pOff = vIdx * 3;
      this.positions[pOff] = sceneX - nx * halfWidth;
      this.positions[pOff + 1] = sceneY;
      this.positions[pOff + 2] = sceneZ - nz * halfWidth;

      this.positions[pOff + 3] = sceneX + nx * halfWidth;
      this.positions[pOff + 4] = sceneY;
      this.positions[pOff + 5] = sceneZ + nz * halfWidth;

      // Blend base player color -> golden glow at high speed & brighten near rider
      const speedNorm = Math.max(0, Math.min(1, (pt.speed - 16) / 12));
      this.tmpColor.copy(this.baseColor).lerp(this.boostColor, speedNorm * 0.72);
      const brightness = 0.55 + 0.45 * t;
      const r = this.tmpColor.r * brightness;
      const g = this.tmpColor.g * brightness;
      const b = this.tmpColor.b * brightness;

      this.colors[pOff] = r;
      this.colors[pOff + 1] = g;
      this.colors[pOff + 2] = b;
      this.colors[pOff + 3] = r;
      this.colors[pOff + 4] = g;
      this.colors[pOff + 5] = b;
    }

    (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    this.geometry.setDrawRange(0, (count - 1) * 6);
  }

  public clear() {
    this.geometry.setDrawRange(0, 0);
  }

  public dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
