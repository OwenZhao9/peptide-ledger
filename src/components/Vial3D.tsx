import React, { useEffect, useRef, useState } from 'react';

export interface Vial3DProps {
  /** Remaining fraction 0..1; drives the liquid column height. */
  fill: number;
  color?: string;
  height?: number;
}

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * Lazy-loaded Three.js vial whose liquid level tracks the remaining fraction.
 * Purely visual: numeric readouts live in the surrounding card.
 */
export const Vial3D: React.FC<Vial3DProps> = ({ fill, color = '#0D9488', height = 200 }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ target: 0, current: 0, color });
  const [failed, setFailed] = useState(false);

  const clamped = Math.min(1, Math.max(0, Number.isFinite(fill) ? fill : 0));
  stateRef.current.target = clamped;
  stateRef.current.color = color;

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
        const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
        camera.position.set(0, 0.18, 7.2);
        camera.lookAt(0, 0.22, 0);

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

        scene.add(new THREE.AmbientLight(0xffffff, 1.5));
        const key = new THREE.DirectionalLight(0xffffff, 2.5);
        key.position.set(3, 5, 6);
        scene.add(key);
        const rim = new THREE.DirectionalLight(0xdbeafe, 1.3);
        rim.position.set(-4, 1, 3);
        scene.add(rim);

        const R = 0.85;
        const H = 2.3;
        const glassMat = track(
          new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.3,
            roughness: 0.06,
            metalness: 0,
            clearcoat: 1,
            clearcoatRoughness: 0.08,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        const body = new THREE.Mesh(track(new THREE.CylinderGeometry(R, R, H, 44, 1, true)), glassMat);
        body.renderOrder = 2;
        scene.add(body);

        const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.72, 0.34, 36, 1, true)), glassMat);
        neck.position.y = H / 2 + 0.17;
        neck.renderOrder = 2;
        scene.add(neck);

        const base = new THREE.Mesh(
          track(new THREE.CylinderGeometry(R, R * 0.94, 0.12, 44)),
          track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.5, metalness: 0.1 }))
        );
        base.position.y = -H / 2 - 0.02;
        scene.add(base);

        const capMat = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.28 }));
        const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.6, 0.6, 0.3, 36)), capMat);
        cap.position.y = 1.57;
        scene.add(cap);
        const capTop = new THREE.Mesh(track(new THREE.TorusGeometry(0.46, 0.055, 12, 36)), capMat);
        capTop.rotation.x = Math.PI / 2;
        capTop.position.y = 1.73;
        scene.add(capTop);
        const stopper = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 28)),
          track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 }))
        );
        stopper.position.y = 1.73;
        scene.add(stopper);

        const liquidMat = track(
          new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.3, metalness: 0.05 })
        );
        const liquid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.74, 0.74, 1, 40)), liquidMat);
        scene.add(liquid);

        const shadow = new THREE.Mesh(
          track(new THREE.CircleGeometry(1.2, 48)),
          track(new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }))
        );
        shadow.rotation.x = -Math.PI / 2;
        shadow.scale.set(0.42, 1, 1);
        shadow.position.set(0, -1.25, 0);
        scene.add(shadow);

        const usable = 1.96;
        const bottomY = -H / 2 + 0.1;
        const updateFill = (f: number) => {
          const h = usable * Math.max(0, Math.min(1, f));
          liquid.visible = h > 0.02;
          liquid.scale.y = Math.max(0.001, h);
          liquid.position.y = bottomY + h / 2;
        };

        stateRef.current.current = stateRef.current.target;
        updateFill(stateRef.current.current);

        const resize = () => {
          const w = host.clientWidth || 160;
          const h = host.clientHeight || 200;
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        };
        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(host);

        let raf = 0;
        const frame = () => {
          raf = requestAnimationFrame(frame);
          const s = stateRef.current;
          s.current += (s.target - s.current) * 0.12;
          updateFill(s.current);
          liquidMat.color.set(s.color);
          renderer.render(scene, camera);
        };
        raf = requestAnimationFrame(frame);

        dispose = () => {
          cancelAnimationFrame(raf);
          observer.disconnect();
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
      <div className="text-xs text-slate-500 text-center py-6">3D view is unavailable in this browser.</div>
    );
  }

  return (
    <div
      ref={hostRef}
      role="img"
      aria-label={`3D vial liquid level at ${Math.round(clamped * 100)} percent remaining`}
      style={{ height }}
      className="w-full rounded-xl overflow-hidden bg-[#F8FAFC] border border-slate-200/70"
    />
  );
};

export default Vial3D;
