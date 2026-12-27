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
}

/**
 * Lofts a continuous elliptical surface through a stack of rings. Continuous
 * surfaces avoid the visible seams produced by overlapping spheres/capsules.
 */
function makeLoftGeometry(THREE: any, rings: Ring[], segments = 40): any {
  const positions: number[] = [];
  const indices: number[] = [];
  const stride = segments + 1;
  rings.forEach((r) => {
    for (let s = 0; s <= segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      positions.push(
        (r.cx ?? 0) + Math.cos(a) * r.rx,
        r.y,
        (r.cz ?? 0) + Math.sin(a) * r.rz
      );
    }
  });
  for (let i = 0; i < rings.length - 1; i++) {
    for (let s = 0; s < segments; s++) {
      const a = i * stride + s;
      const b = a + stride;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const TORSO: Ring[] = [
  { y: 2.06, rx: 0.02, rz: 0.02 },
  { y: 2.02, rx: 0.38, rz: 0.26 },
  { y: 1.96, rx: 0.62, rz: 0.31 },
  { y: 1.88, rx: 0.71, rz: 0.34 },
  { y: 1.72, rx: 0.72, rz: 0.37 },
  { y: 1.52, rx: 0.68, rz: 0.38 },
  { y: 1.3, rx: 0.6, rz: 0.34 },
  { y: 1.08, rx: 0.53, rz: 0.31 },
  { y: 0.86, rx: 0.54, rz: 0.32 },
  { y: 0.62, rx: 0.62, rz: 0.35 },
  { y: 0.34, rx: 0.64, rz: 0.36 },
  { y: 0.08, rx: 0.56, rz: 0.33 },
  { y: -0.16, rx: 0.36, rz: 0.26 },
  { y: -0.24, rx: 0.02, rz: 0.02 },
];

const HEAD: Ring[] = [
  { y: 2.0, rx: 0.17, rz: 0.16 },
  { y: 2.12, rx: 0.165, rz: 0.155 },
  { y: 2.28, rx: 0.175, rz: 0.16 },
  { y: 2.36, rx: 0.24, rz: 0.21 },
  { y: 2.5, rx: 0.32, rz: 0.27 },
  { y: 2.64, rx: 0.385, rz: 0.315 },
  { y: 2.8, rx: 0.4, rz: 0.33 },
  { y: 2.96, rx: 0.34, rz: 0.28 },
  { y: 3.08, rx: 0.18, rz: 0.15 },
  { y: 3.11, rx: 0.02, rz: 0.02 },
];

const ARM: Ring[] = [
  { y: 1.98, rx: 0.02, rz: 0.02, cx: 0.66 },
  { y: 1.94, rx: 0.21, rz: 0.21, cx: 0.69 },
  { y: 1.78, rx: 0.2, rz: 0.2, cx: 0.77 },
  { y: 1.56, rx: 0.155, rz: 0.15, cx: 0.81 },
  { y: 1.22, rx: 0.13, rz: 0.13, cx: 0.85 },
  { y: 0.96, rx: 0.14, rz: 0.13, cx: 0.87 },
  { y: 0.58, rx: 0.1, rz: 0.095, cx: 0.9 },
  { y: 0.4, rx: 0.095, rz: 0.075, cx: 0.91 },
  { y: 0.28, rx: 0.02, rz: 0.02, cx: 0.91 },
];

const LEG: Ring[] = [
  { y: 0.18, rx: 0.02, rz: 0.02, cx: 0.29 },
  { y: 0.14, rx: 0.3, rz: 0.3, cx: 0.3 },
  { y: -0.16, rx: 0.28, rz: 0.28, cx: 0.32 },
  { y: -0.62, rx: 0.23, rz: 0.23, cx: 0.34 },
  { y: -1.08, rx: 0.19, rz: 0.19, cx: 0.35 },
  { y: -1.34, rx: 0.21, rz: 0.2, cx: 0.35 },
  { y: -1.88, rx: 0.14, rz: 0.14, cx: 0.36 },
  { y: -2.22, rx: 0.1, rz: 0.1, cx: 0.36 },
  { y: -2.3, rx: 0.02, rz: 0.02, cx: 0.36 },
];

function mirror(rings: Ring[]): Ring[] {
  return rings.map((r) => ({ ...r, cx: -(r.cx ?? 0) }));
}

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

        scene.add(new THREE.AmbientLight(0xffffff, 1.05));
        scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 0.75));
        const keyLight = new THREE.DirectionalLight(0xffffff, 2.15);
        keyLight.position.set(3.5, 6, 7);
        scene.add(keyLight);
        const rimLight = new THREE.DirectionalLight(0xe0f2fe, 1.55);
        rimLight.position.set(-4, 3.5, -6);
        scene.add(rimLight);
        const fill = new THREE.DirectionalLight(0xffffff, 0.55);
        fill.position.set(-5, -1, 4);
        scene.add(fill);

        const figure = new THREE.Group();
        scene.add(figure);

        const skinMat = track(
          new THREE.MeshPhysicalMaterial({
            color: 0xe6d2c1,
            roughness: 0.78,
            metalness: 0,
            clearcoat: 0.12,
            clearcoatRoughness: 0.7,
            sheen: 0.35,
            sheenColor: new THREE.Color(0xffffff),
          })
        );
        const bodyMeshes: any[] = [];
        const addLoft = (rings: Ring[]) => {
          const mesh = new THREE.Mesh(track(makeLoftGeometry(THREE, rings)), skinMat);
          figure.add(mesh);
          bodyMeshes.push(mesh);
          return mesh;
        };
        const addShape = (geo: any, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
          const mesh = new THREE.Mesh(track(geo), skinMat);
          mesh.position.set(x, y, z);
          mesh.scale.set(sx, sy, sz);
          figure.add(mesh);
          bodyMeshes.push(mesh);
          return mesh;
        };

        addLoft(TORSO);
        addLoft(HEAD);
        addLoft(ARM);
        addLoft(mirror(ARM));
        addLoft(LEG);
        addLoft(mirror(LEG));
        addShape(new THREE.SphereGeometry(0.09, 20, 14), 0.91, 0.29, 0, 1, 1.55, 0.62);
        addShape(new THREE.SphereGeometry(0.09, 20, 14), -0.91, 0.29, 0, 1, 1.55, 0.62);
        addShape(new THREE.SphereGeometry(0.11, 20, 14), 0.36, -2.29, 0.13, 1, 0.55, 1.9);
        addShape(new THREE.SphereGeometry(0.11, 20, 14), -0.36, -2.29, 0.13, 1, 0.55, 1.9);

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
