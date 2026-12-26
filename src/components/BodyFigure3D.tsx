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
  ab_ul: { x: 0.36, y: 0.74, z: 0.43, back: false },
  ab_ur: { x: -0.36, y: 0.74, z: 0.43, back: false },
  ab_ll: { x: 0.36, y: 0.28, z: 0.45, back: false },
  ab_lr: { x: -0.36, y: 0.28, z: 0.45, back: false },
  thigh_l: { x: 0.38, y: -1.2, z: 0.27, back: false },
  thigh_r: { x: -0.38, y: -1.2, z: 0.27, back: false },
  delt_l: { x: 1.0, y: 1.42, z: -0.17, back: true },
  delt_r: { x: -1.0, y: 1.42, z: -0.17, back: true },
  glute_l: { x: 0.3, y: -0.26, z: -0.45, back: true },
  glute_r: { x: -0.3, y: -0.26, z: -0.45, back: true },
};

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
        scene.background = new THREE.Color('#F8FAFC');
        const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
        camera.position.set(0, 0.15, 13.4);
        camera.lookAt(0, 0.12, 0);

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
        renderer.setClearColor(0xf8fafc, 1);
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

        scene.add(new THREE.AmbientLight(0xffffff, 1.55));
        const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
        keyLight.position.set(3, 6, 7);
        scene.add(keyLight);
        const backLight = new THREE.DirectionalLight(0xffffff, 1.9);
        backLight.position.set(-3, 4, -7);
        scene.add(backLight);
        const fill = new THREE.DirectionalLight(0xdbeafe, 1.0);
        fill.position.set(-5, -1, 3);
        scene.add(fill);

        const figure = new THREE.Group();
        scene.add(figure);

        const skinMat = track(
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6, metalness: 0.04 })
        );
        const bodyMeshes: any[] = [];
        const addPart = (geo: any, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
          const mesh = new THREE.Mesh(track(geo), skinMat);
          mesh.position.set(x, y, z);
          mesh.scale.set(sx, sy, sz);
          figure.add(mesh);
          bodyMeshes.push(mesh);
          return mesh;
        };

        addPart(new THREE.SphereGeometry(0.4, 36, 24), 0, 2.55, 0, 1, 1.05, 0.94);
        addPart(new THREE.CylinderGeometry(0.17, 0.2, 0.42, 24), 0, 2.08, 0);
        addPart(new THREE.CapsuleGeometry(0.62, 1.0, 12, 28), 0, 0.86, 0, 1.18, 1, 0.68);
        addPart(new THREE.SphereGeometry(0.62, 28, 20), 0, -0.24, 0, 1.12, 0.56, 0.68);
        addPart(new THREE.CapsuleGeometry(0.16, 1.35, 10, 20), 1.03, 0.72, 0);
        addPart(new THREE.CapsuleGeometry(0.16, 1.35, 10, 20), -1.03, 0.72, 0);
        addPart(new THREE.CapsuleGeometry(0.23, 1.45, 10, 22), 0.36, -1.56, 0);
        addPart(new THREE.CapsuleGeometry(0.23, 1.45, 10, 22), -0.36, -1.56, 0);

        const shadow = new THREE.Mesh(
          track(new THREE.CircleGeometry(1.0, 48)),
          track(new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }))
        );
        shadow.rotation.x = -Math.PI / 2;
        shadow.scale.set(1, 0.42, 1);
        shadow.position.set(0, -2.86, 0);
        scene.add(shadow);

        const spotGeo = track(new THREE.SphereGeometry(0.115, 24, 18));
        const haloGeo = track(new THREE.SphereGeometry(0.2, 20, 16));
        const ringGeo = track(new THREE.TorusGeometry(0.205, 0.032, 12, 40));
        const ringMat = track(new THREE.MeshBasicMaterial({ color: 0x0f172a }));
        const spots = {} as Record<
          InjectionSiteId,
          { mat: any; halo: any; ring: any }
        >;
        const spotList: any[] = [];

        (Object.keys(SITE_POSITIONS) as InjectionSiteId[]).forEach((siteId) => {
          const pos = SITE_POSITIONS[siteId];
          const mat = track(
            new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.05 })
          );
          const mesh = new THREE.Mesh(spotGeo, mat);
          mesh.position.set(pos.x, pos.y, pos.z);
          mesh.userData.siteId = siteId;
          figure.add(mesh);
          spotList.push(mesh);

          const halo = new THREE.Mesh(
            haloGeo,
            track(new THREE.MeshBasicMaterial({ color: 0x10b981 }))
          );
          halo.visible = false;
          mesh.add(halo);

          const ring = new THREE.Mesh(ringGeo, ringMat);
          ring.visible = false;
          mesh.add(ring);

          spots[siteId] = { mat, halo, ring };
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
                ? '#10B981'
                : isRecent
                  ? '#F59E0B'
                  : '#94A3B8';
            entry.mat.color.set(color);
            entry.mat.emissive.set(color);
            entry.mat.emissiveIntensity = isSuggested ? 0.4 : 0.12;
            entry.halo.visible = isSuggested && !isSelected;
            entry.ring.visible = isSelected;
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
      className="w-full rounded-xl overflow-hidden bg-[#F8FAFC] border border-slate-200/70"
    />
  );
};

export default BodyFigure3D;
