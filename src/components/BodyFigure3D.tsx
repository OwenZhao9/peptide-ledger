import React, { useEffect, useRef, useState } from 'react';
import { InjectionSiteId } from '../types';

export interface BodyFigure3DProps {
  side: 'front' | 'back';
  selectedSite: InjectionSiteId;
  suggestedSite: InjectionSiteId;
  recentSites: InjectionSiteId[];
  onSelectSite: (id: InjectionSiteId) => void;
  height?: number;
}

interface SitePosition {
  x: number;
  y: number;
  z: number;
  back: boolean;
}

export const SITE_POSITIONS: Record<InjectionSiteId, SitePosition> = {
  ab_ul: { x: 0.24, y: 0.98, z: 0.35, back: false },
  ab_ur: { x: -0.24, y: 0.98, z: 0.35, back: false },
  ab_ll: { x: 0.26, y: 0.62, z: 0.375, back: false },
  ab_lr: { x: -0.26, y: 0.62, z: 0.375, back: false },
  thigh_l: { x: 0.34, y: -0.82, z: 0.26, back: false },
  thigh_r: { x: -0.34, y: -0.82, z: 0.26, back: false },
  delt_l: { x: 0.79, y: 1.76, z: -0.2, back: true },
  delt_r: { x: -0.79, y: 1.76, z: -0.2, back: true },
  glute_l: { x: 0.3, y: 0.3, z: -0.37, back: true },
  glute_r: { x: -0.3, y: 0.3, z: -0.37, back: true },
};

interface Ring {
  y: number;
  rx: number;
  rz: number;
  cx?: number;
  cz?: number;
  /** Vertex shading multiplier for ambient occlusion at joints and creases. */
  shade?: number;
  /** Front mid-line projection (chest, abdomen). */
  frontBulge?: number;
  /** Rear projection on either side of the mid-line (glutes). */
  backBulge?: number;
  /** Rear mid-line indentation (spinal groove / gluteal cleft). */
  groove?: number;
}

const RING_KEYS = ['y', 'rx', 'rz', 'cx', 'cz', 'shade', 'frontBulge', 'backBulge', 'groove'] as const;

/** Catmull-Rom interpolation between control rings for a finer, smoother surface. */
function densify(rings: Ring[], steps = 3): Ring[] {
  const value = (r: Ring, k: string): number =>
    (r as unknown as Record<string, number>)[k] ?? (k === 'shade' ? 1 : 0);
  const out: Ring[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const p0 = rings[Math.max(0, i - 1)];
    const p1 = rings[i];
    const p2 = rings[i + 1];
    const p3 = rings[Math.min(rings.length - 1, i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const r: Record<string, number> = {};
      RING_KEYS.forEach((k) => {
        const a = value(p0, k);
        const b = value(p1, k);
        const c = value(p2, k);
        const d = value(p3, k);
        r[k] = 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      });
      out.push(r as unknown as Ring);
    }
  }
  out.push(rings[rings.length - 1]);
  return out;
}

interface Bulge {
  x: number;
  y: number;
  rx: number;
  ry: number;
  amount: number;
  back?: boolean;
}

interface LoftOptions {
  segments?: number;
  /** Superellipse exponent: 2 = ellipse, >2 = squarer anatomical cross-section. */
  exponent?: number;
  steps?: number;
  bulges?: Bulge[];
}

/**
 * Lofts a continuous surface through anatomical cross-sections. A superellipse
 * cross-section plus per-angle front/back modulation approximates the thorax,
 * spinal groove, gluteal cleft and muscle bellies without stacked primitives.
 */
function makeLoftGeometry(THREE: any, rings: Ring[], opts: LoftOptions = {}): any {
  const segments = opts.segments ?? 64;
  const power = 2 / (opts.exponent ?? 2);
  const bulges = opts.bulges ?? [];
  const dense = densify(rings, opts.steps ?? 3);
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const stride = segments + 1;

  dense.forEach((r) => {
    const frontBulge = r.frontBulge ?? 0;
    const backBulge = r.backBulge ?? 0;
    const groove = r.groove ?? 0;
    const shade = r.shade ?? 1;
    for (let s = 0; s <= segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const cx = Math.sign(c) * Math.pow(Math.abs(c), power);
      const sz = Math.sign(sn) * Math.pow(Math.abs(sn), power);
      const front = Math.max(0, sn);
      const back = Math.max(0, -sn);
      const midLine = Math.exp(-Math.pow(c / 0.2, 2));
      const wideMid = Math.exp(-Math.pow(c / 0.62, 2));
      const x = (r.cx ?? 0) + cx * r.rx;
      let z = (r.cz ?? 0) + sz * r.rz;
      z += frontBulge * front * wideMid;
      z -= backBulge * back * (1 - 0.85 * midLine);
      z += groove * back * midLine;
      let bulgeZ = 0;
      let bulgeShade = 0;
      for (const b of bulges) {
        const g = Math.exp(-Math.pow((x - b.x) / b.rx, 2) - Math.pow((r.y - b.y) / b.ry, 2));
        if (g < 0.002) continue;
        const facing = b.back ? back : front;
        bulgeZ += b.amount * g * facing;
        // A soft crease at each muscle boundary keeps the anatomy legible head-on.
        bulgeShade += facing * (0.09 * g - 0.45 * g * (1 - g));
      }
      z += bulgeZ;
      positions.push(x, r.y, z);
      const hipCrease =
        Math.exp(-Math.pow((r.y - 0.1) / 0.12, 2)) *
        Math.exp(-Math.pow((Math.abs(x) - 0.32) / 0.2, 2));
      const ao = Math.max(0.62, Math.min(1.12, shade + bulgeShade)) *
        (1 - 0.09 * back) *
        (1 - 0.28 * Math.pow(Math.abs(c), 3)) *
        (1 - 0.1 * hipCrease) *
        (1 - 0.18 * Math.min(1, groove / 0.025) * back * midLine);
      colors.push(ao, ao, ao);
    }
  });
  for (let i = 0; i < dense.length - 1; i++) {
    for (let s = 0; s < segments; s++) {
      const a = i * stride + s;
      const b = a + stride;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const TORSO: Ring[] = [
  { y: 2.06, rx: 0.02, rz: 0.02 },
  { y: 2.02, rx: 0.4, rz: 0.27, shade: 0.92 },
  { y: 1.96, rx: 0.64, rz: 0.32, shade: 0.94 },
  { y: 1.9, rx: 0.71, rz: 0.345, groove: 0.018 },
  { y: 1.78, rx: 0.72, rz: 0.37, frontBulge: 0.035, groove: 0.022 },
  { y: 1.62, rx: 0.7, rz: 0.385, frontBulge: 0.045, groove: 0.024 },
  { y: 1.44, rx: 0.65, rz: 0.36, frontBulge: 0.025, groove: 0.024 },
  { y: 1.28, rx: 0.59, rz: 0.33, groove: 0.022 },
  { y: 1.12, rx: 0.535, rz: 0.305, groove: 0.02 },
  { y: 0.98, rx: 0.525, rz: 0.305, frontBulge: 0.012, groove: 0.018 },
  { y: 0.84, rx: 0.545, rz: 0.32, frontBulge: 0.015, groove: 0.016 },
  { y: 0.68, rx: 0.6, rz: 0.345, groove: 0.014 },
  { y: 0.5, rx: 0.635, rz: 0.36, backBulge: 0.02, groove: 0.016 },
  { y: 0.32, rx: 0.64, rz: 0.365, backBulge: 0.035, groove: 0.022 },
  { y: 0.14, rx: 0.6, rz: 0.34, backBulge: 0.02, groove: 0.018 },
  { y: 0.0, rx: 0.5, rz: 0.3, shade: 0.94 },
  { y: -0.14, rx: 0.36, rz: 0.25, shade: 0.88 },
  { y: -0.22, rx: 0.02, rz: 0.02, shade: 0.88 },
];

const HEAD: Ring[] = [
  { y: 2.0, rx: 0.17, rz: 0.16, shade: 0.86 },
  { y: 2.1, rx: 0.162, rz: 0.152, shade: 0.9 },
  { y: 2.24, rx: 0.17, rz: 0.16, shade: 0.93 },
  { y: 2.32, rx: 0.205, rz: 0.185 },
  { y: 2.42, rx: 0.275, rz: 0.235 },
  { y: 2.54, rx: 0.335, rz: 0.285 },
  { y: 2.68, rx: 0.385, rz: 0.32 },
  { y: 2.82, rx: 0.398, rz: 0.33 },
  { y: 2.96, rx: 0.35, rz: 0.29 },
  { y: 3.06, rx: 0.22, rz: 0.18 },
  { y: 3.12, rx: 0.02, rz: 0.02 },
];

const ARM: Ring[] = [
  { y: 1.98, rx: 0.02, rz: 0.02, cx: 0.63, shade: 0.82 },
  { y: 1.94, rx: 0.215, rz: 0.21, cx: 0.67, shade: 0.88 },
  { y: 1.84, rx: 0.215, rz: 0.205, cx: 0.73 },
  { y: 1.7, rx: 0.19, rz: 0.185, cx: 0.775 },
  { y: 1.52, rx: 0.165, rz: 0.16, cx: 0.805 },
  { y: 1.34, rx: 0.15, rz: 0.145, cx: 0.83 },
  { y: 1.18, rx: 0.132, rz: 0.128, cx: 0.85, shade: 0.9 },
  { y: 1.02, rx: 0.145, rz: 0.135, cx: 0.87 },
  { y: 0.8, rx: 0.13, rz: 0.12, cx: 0.885 },
  { y: 0.58, rx: 0.1, rz: 0.095, cx: 0.9, shade: 0.92 },
  { y: 0.44, rx: 0.092, rz: 0.075, cx: 0.905 },
  { y: 0.32, rx: 0.085, rz: 0.07, cx: 0.91 },
  { y: 0.26, rx: 0.02, rz: 0.02, cx: 0.91 },
];

const LEG: Ring[] = [
  { y: 0.16, rx: 0.02, rz: 0.02, cx: 0.29, shade: 0.84 },
  { y: 0.12, rx: 0.3, rz: 0.3, cx: 0.3, shade: 0.9 },
  { y: -0.1, rx: 0.29, rz: 0.285, cx: 0.315 },
  { y: -0.36, rx: 0.265, rz: 0.26, cx: 0.33 },
  { y: -0.62, rx: 0.235, rz: 0.23, cx: 0.34 },
  { y: -0.9, rx: 0.205, rz: 0.205, cx: 0.35, shade: 0.94 },
  { y: -1.1, rx: 0.19, rz: 0.19, cx: 0.35, shade: 0.9 },
  { y: -1.28, rx: 0.205, rz: 0.2, cx: 0.35 },
  { y: -1.46, rx: 0.215, rz: 0.205, cx: 0.355 },
  { y: -1.7, rx: 0.175, rz: 0.17, cx: 0.36 },
  { y: -1.92, rx: 0.135, rz: 0.13, cx: 0.36, shade: 0.9 },
  { y: -2.16, rx: 0.105, rz: 0.1, cx: 0.36 },
  { y: -2.3, rx: 0.02, rz: 0.02, cx: 0.36 },
];

function mirror(rings: Ring[]): Ring[] {
  return rings.map((r) => ({ ...r, cx: -(r.cx ?? 0) }));
}

function mirrorBulges(bulges: Bulge[]): Bulge[] {
  return bulges.map((b) => ({ ...b, x: -b.x }));
}

/** Gaussian anatomical landmarks applied to the lofted surface, so the detail stays continuous. */
const TORSO_BULGES: Bulge[] = [
  // Clavicular ridges and the suprasternal notch.
  { x: 0.32, y: 1.94, rx: 0.3, ry: 0.055, amount: 0.045 },
  { x: -0.32, y: 1.94, rx: 0.3, ry: 0.055, amount: 0.045 },
  { x: 0, y: 1.95, rx: 0.1, ry: 0.06, amount: -0.022 },
  // Pectorals and the costal margin.
  { x: 0.3, y: 1.62, rx: 0.22, ry: 0.17, amount: 0.085 },
  { x: -0.3, y: 1.62, rx: 0.22, ry: 0.17, amount: 0.085 },
  { x: 0.36, y: 1.3, rx: 0.18, ry: 0.1, amount: 0.022 },
  { x: -0.36, y: 1.3, rx: 0.18, ry: 0.1, amount: 0.022 },
  // Rectus abdominis, navel and obliques.
  { x: 0.12, y: 1.02, rx: 0.085, ry: 0.22, amount: 0.032 },
  { x: -0.12, y: 1.02, rx: 0.085, ry: 0.22, amount: 0.032 },
  { x: 0, y: 0.88, rx: 0.05, ry: 0.05, amount: -0.02 },
  { x: 0.42, y: 0.95, rx: 0.14, ry: 0.2, amount: 0.025 },
  { x: -0.42, y: 0.95, rx: 0.14, ry: 0.2, amount: 0.025 },
  { x: 0.54, y: 0.68, rx: 0.13, ry: 0.12, amount: 0.03 },
  { x: -0.54, y: 0.68, rx: 0.13, ry: 0.12, amount: 0.03 },
  // Tendinous intersections across the rectus abdominis.
  { x: 0.12, y: 1.16, rx: 0.09, ry: 0.025, amount: -0.014 },
  { x: -0.12, y: 1.16, rx: 0.09, ry: 0.025, amount: -0.014 },
  { x: 0.12, y: 0.94, rx: 0.09, ry: 0.025, amount: -0.014 },
  { x: -0.12, y: 0.94, rx: 0.09, ry: 0.025, amount: -0.014 },
  // Rear: trapezius, scapulae, erector spinae and glutes.
  { x: 0, y: 1.95, rx: 0.3, ry: 0.1, amount: 0.022, back: true },
  { x: 0.36, y: 1.7, rx: 0.2, ry: 0.22, amount: 0.06, back: true },
  { x: -0.36, y: 1.7, rx: 0.2, ry: 0.22, amount: 0.06, back: true },
  { x: 0.18, y: 1.2, rx: 0.12, ry: 0.45, amount: 0.03, back: true },
  { x: -0.18, y: 1.2, rx: 0.12, ry: 0.45, amount: 0.03, back: true },
  { x: 0.42, y: 0.42, rx: 0.18, ry: 0.18, amount: 0.035, back: true },
  { x: -0.42, y: 0.42, rx: 0.18, ry: 0.18, amount: 0.035, back: true },
];

const HEAD_BULGES: Bulge[] = [
  { x: 0, y: 2.55, rx: 0.075, ry: 0.11, amount: 0.085 },
  { x: 0, y: 2.36, rx: 0.13, ry: 0.06, amount: 0.045 },
  { x: 0.15, y: 2.72, rx: 0.12, ry: 0.06, amount: 0.025 },
  { x: -0.15, y: 2.72, rx: 0.12, ry: 0.06, amount: 0.025 },
  { x: 0.25, y: 2.48, rx: 0.1, ry: 0.1, amount: 0.025 },
  { x: -0.25, y: 2.48, rx: 0.1, ry: 0.1, amount: 0.025 },
  { x: 0, y: 2.8, rx: 0.25, ry: 0.2, amount: 0.02, back: true },
  // Sternocleidomastoid, larynx, eye sockets, nose wings and lips.
  { x: 0.12, y: 2.2, rx: 0.06, ry: 0.14, amount: 0.018 },
  { x: -0.12, y: 2.2, rx: 0.06, ry: 0.14, amount: 0.018 },
  { x: 0, y: 2.18, rx: 0.05, ry: 0.06, amount: 0.015 },
  { x: 0.16, y: 2.68, rx: 0.1, ry: 0.06, amount: -0.028 },
  { x: -0.16, y: 2.68, rx: 0.1, ry: 0.06, amount: -0.028 },
  { x: 0.055, y: 2.52, rx: 0.04, ry: 0.04, amount: 0.02 },
  { x: -0.055, y: 2.52, rx: 0.04, ry: 0.04, amount: 0.02 },
  { x: 0, y: 2.42, rx: 0.1, ry: 0.035, amount: 0.02 },
];

const ARM_BULGES: Bulge[] = [
  { x: 0.75, y: 1.8, rx: 0.16, ry: 0.18, amount: 0.035 },
  { x: 0.82, y: 1.45, rx: 0.1, ry: 0.2, amount: 0.025 },
  { x: 0.88, y: 0.95, rx: 0.09, ry: 0.22, amount: 0.018 },
];

const LEG_BULGES: Bulge[] = [
  { x: 0.35, y: -1.1, rx: 0.09, ry: 0.11, amount: 0.045 },
  { x: 0.34, y: -0.55, rx: 0.14, ry: 0.35, amount: 0.03 },
  { x: 0.2, y: -0.4, rx: 0.1, ry: 0.3, amount: 0.02 },
  { x: 0.35, y: -1.65, rx: 0.07, ry: 0.3, amount: 0.02 },
  { x: 0.28, y: -1.4, rx: 0.08, ry: 0.2, amount: 0.025, back: true },
  { x: 0.42, y: -1.4, rx: 0.08, ry: 0.2, amount: 0.025, back: true },
  { x: 0.36, y: -1.95, rx: 0.06, ry: 0.15, amount: -0.015, back: true },
];

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export const BodyFigure3D: React.FC<BodyFigure3DProps> = ({
  side,
  selectedSite,
  suggestedSite,
  recentSites,
  onSelectSite,
  height = 300,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ side, selectedSite, suggestedSite, recentSites });
  stateRef.current = { side, selectedSite, suggestedSite, recentSites };
  const selectRef = useRef(onSelectSite);
  selectRef.current = onSelectSite;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    if (!supportsWebGL()) {
      setFailed(true);
      return;
    }

    import('three')
      .then((THREE) => {
        const host = hostRef.current;
        if (cancelled || !host) return;

        const scene = new THREE.Scene();
        scene.background = new THREE.Color('#FFFFFF');
        const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
        camera.position.set(0, 0.4, 13.6);
        camera.lookAt(0, 0.4, 0);

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
        renderer.setClearColor(0xffffff, 1);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.domElement.style.display = 'block';
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        host.appendChild(renderer.domElement);

        const disposables: { dispose: () => void }[] = [];
        const track = <T extends { dispose: () => void }>(item: T): T => {
          disposables.push(item);
          return item;
        };

        scene.add(new THREE.AmbientLight(0xffffff, 0.5));
        scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 0.32));
        const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
        keyLight.position.set(6, 3, 4.5);
        scene.add(keyLight);
        const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.9);
        rimLight.position.set(-4, 3.5, -6);
        scene.add(rimLight);
        const fill = new THREE.DirectionalLight(0xffffff, 0.25);
        fill.position.set(-5, -1, 4);
        scene.add(fill);

        const figure = new THREE.Group();
        scene.add(figure);

        const skinMat = track(
          new THREE.MeshPhysicalMaterial({
            color: 0xe6c9ae,
            vertexColors: true,
            roughness: 0.85,
            metalness: 0,
            clearcoat: 0.05,
            clearcoatRoughness: 0.8,
            sheen: 0.15,
            sheenColor: new THREE.Color(0xffffff),
          })
        );
        const bodyMeshes: any[] = [];
        const addLoft = (rings: Ring[], opts?: LoftOptions) => {
          const mesh = new THREE.Mesh(track(makeLoftGeometry(THREE, rings, opts)), skinMat);
          figure.add(mesh);
          bodyMeshes.push(mesh);
          return mesh;
        };
        const addShape = (
          geo: any,
          x: number,
          y: number,
          z: number,
          sx = 1,
          sy = 1,
          sz = 1,
          rotateZ = 0
        ) => {
          const count = geo.attributes.position.count as number;
          const cols = new Float32Array(count * 3);
          cols.fill(1);
          geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
          const mesh = new THREE.Mesh(track(geo), skinMat);
          mesh.position.set(x, y, z);
          mesh.scale.set(sx, sy, sz);
          mesh.rotation.z = rotateZ;
          figure.add(mesh);
          bodyMeshes.push(mesh);
          return mesh;
        };

        const TORSO_OPTS: LoftOptions = {
          exponent: 2.3,
          segments: 72,
          steps: 3,
          bulges: TORSO_BULGES,
        };
        const LIMB_OPTS: LoftOptions = { exponent: 2, segments: 56, steps: 3 };
        addLoft(TORSO, TORSO_OPTS);
        addLoft(HEAD, { ...LIMB_OPTS, segments: 64, bulges: HEAD_BULGES });
        addLoft(ARM, { ...LIMB_OPTS, bulges: ARM_BULGES });
        addLoft(mirror(ARM), { ...LIMB_OPTS, bulges: mirrorBulges(ARM_BULGES) });
        addLoft(LEG, { ...LIMB_OPTS, bulges: LEG_BULGES });
        addLoft(mirror(LEG), { ...LIMB_OPTS, bulges: mirrorBulges(LEG_BULGES) });

        // Hands, feet and ears are separate small volumes; everything else is part of the loft.
        addShape(new THREE.SphereGeometry(0.09, 24, 18), 0.91, 0.29, 0, 1, 1.55, 0.62);
        addShape(new THREE.SphereGeometry(0.09, 24, 18), -0.91, 0.29, 0, 1, 1.55, 0.62);
        addShape(new THREE.SphereGeometry(0.11, 24, 18), 0.36, -2.29, 0.13, 1, 0.55, 1.9);
        addShape(new THREE.SphereGeometry(0.11, 24, 18), -0.36, -2.29, 0.13, 1, 0.55, 1.9);
        addShape(new THREE.SphereGeometry(0.095, 24, 18), 0.385, 2.56, 0.01, 0.45, 1.15, 0.7);
        addShape(new THREE.SphereGeometry(0.095, 24, 18), -0.385, 2.56, 0.01, 0.45, 1.15, 0.7);
        for (let i = 0; i < 4; i++) {
          const fx = 0.865 + i * 0.03;
          addShape(new THREE.SphereGeometry(0.028, 16, 12), fx, 0.11, 0.008, 0.7, 2, 0.7);
          addShape(new THREE.SphereGeometry(0.028, 16, 12), -fx, 0.11, 0.008, 0.7, 2, 0.7);
        }
        addShape(new THREE.SphereGeometry(0.032, 16, 12), 0.845, 0.22, 0.035, 0.8, 1.5, 0.8, -0.6);
        addShape(new THREE.SphereGeometry(0.032, 16, 12), -0.845, 0.22, 0.035, 0.8, 1.5, 0.8, 0.6);

        const markerGeo = track(new THREE.SphereGeometry(0.105, 24, 18));
        const ringGeo = track(new THREE.TorusGeometry(0.19, 0.028, 12, 40));
        const discGeo = track(new THREE.CircleGeometry(0.145, 32));
        const discMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
        const spots = {} as Record<InjectionSiteId, { mat: any; ring: any; disc: any }>;
        const spotList: any[] = [];

        (Object.keys(SITE_POSITIONS) as InjectionSiteId[]).forEach((siteId) => {
          const pos = SITE_POSITIONS[siteId];
          const mat = track(
            new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.05 })
          );
          const mesh = new THREE.Mesh(markerGeo, mat);
          mesh.position.set(pos.x, pos.y, pos.z);
          mesh.userData.siteId = siteId;
          figure.add(mesh);
          spotList.push(mesh);

          const disc = new THREE.Mesh(discGeo, discMat);
          disc.position.z = pos.back ? -0.09 : 0.09;
          disc.visible = false;
          mesh.add(disc);

          const ring = new THREE.Mesh(
            ringGeo,
            track(new THREE.MeshBasicMaterial({ color: 0x0f172a }))
          );
          ring.position.z = pos.back ? -0.11 : 0.11;
          ring.visible = false;
          mesh.add(ring);

          spots[siteId] = { mat, ring, disc };
        });

        const applyVisuals = () => {
          const s = stateRef.current;
          (Object.keys(spots) as InjectionSiteId[]).forEach((siteId) => {
            const entry = spots[siteId];
            const isSelected = s.selectedSite === siteId;
            const isSuggested = s.suggestedSite === siteId;
            const isRecent = s.recentSites.includes(siteId);
            const color = isSelected
              ? '#0F172A'
              : isSuggested
                ? '#059669'
                : isRecent
                  ? '#D97706'
                  : '#94A3B8';
            entry.mat.color.set(color);
            entry.mat.emissive.set(color);
            entry.mat.emissiveIntensity = isSuggested ? 0.35 : 0.1;
            entry.ring.visible = isSelected || isSuggested;
            entry.disc.visible = isSelected;
          });
        };
        applyVisuals();

        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        const pick = (ev: PointerEvent): InjectionSiteId | null => {
          const rect = renderer.domElement.getBoundingClientRect();
          pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObjects([...bodyMeshes, ...spotList], false);
          const first = hits[0];
          if (first && typeof first.object.userData.siteId === 'string') {
            return first.object.userData.siteId as InjectionSiteId;
          }
          return null;
        };
        const onDown = (ev: PointerEvent) => {
          const site = pick(ev);
          if (site) selectRef.current(site);
        };
        const onMove = (ev: PointerEvent) => {
          renderer.domElement.style.cursor = pick(ev) ? 'pointer' : 'default';
        };
        renderer.domElement.addEventListener('pointerdown', onDown);
        renderer.domElement.addEventListener('pointermove', onMove);

        const resize = () => {
          const w = host.clientWidth || 240;
          const h = host.clientHeight || 300;
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        };
        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(host);

        let rotationY = stateRef.current.side === 'back' ? Math.PI : 0;
        figure.rotation.y = rotationY;
        let raf = 0;
        const frame = () => {
          raf = requestAnimationFrame(frame);
          const target = stateRef.current.side === 'back' ? Math.PI : 0;
          rotationY += (target - rotationY) * 0.14;
          figure.rotation.y = rotationY;
          applyVisuals();
          renderer.render(scene, camera);
        };
        raf = requestAnimationFrame(frame);

        dispose = () => {
          cancelAnimationFrame(raf);
          observer.disconnect();
          renderer.domElement.removeEventListener('pointerdown', onDown);
          renderer.domElement.removeEventListener('pointermove', onMove);
          disposables.forEach((item) => item.dispose());
          renderer.dispose();
          renderer.domElement.remove();
        };
        if (cancelled) dispose();
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      if (dispose) dispose();
    };
  }, []);

  if (failed) {
    return (
      <div className="text-xs text-slate-500 text-center py-6">
        3D view is unavailable in this browser.
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      role="img"
      aria-label={`3D body map, ${side} view, selected site ${selectedSite}`}
      style={{ height }}
      className="w-full rounded-xl overflow-hidden bg-white border border-slate-200"
    />
  );
};

export default BodyFigure3D;
