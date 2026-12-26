import React, { useEffect, useRef, useState } from 'react';

export interface Syringe3DProps {
  maxUnits: number;
  majorStep: number;
  minorStep: number;
  drawUnits: number;
  drawMl: number;
  exceeds?: boolean;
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

function buildTickTexture(
  THREE: any,
  maxUnits: number,
  majorStep: number,
  minorStep: number
): any {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const padY = 26;
  const usable = h - padY * 2;
  const yFor = (value: number) => padY + (value / maxUnits) * usable;

  ctx.strokeStyle = '#334155';
  ctx.fillStyle = '#334155';
  ctx.font = '700 58px "JetBrains Mono", ui-monospace, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const step = minorStep > 0 ? minorStep : 1;
  for (let v = 0; v <= maxUnits + 1e-6; v += step) {
    const y = yFor(v);
    const isMajor = Math.abs(v / majorStep - Math.round(v / majorStep)) < 1e-6;
    if (!isMajor && Math.abs((v / step) % 2) > 1e-6 && maxUnits > 40) continue;
    const tickStart = isMajor ? w - 190 : w - 110;
    ctx.lineWidth = isMajor ? 11 : 6;
    ctx.beginPath();
    ctx.moveTo(tickStart, y);
    ctx.lineTo(w - 16, y);
    ctx.stroke();
    if (isMajor) {
      ctx.fillText(String(Math.round(v)), 14, y);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export const Syringe3D: React.FC<Syringe3DProps> = ({
  maxUnits,
  majorStep,
  minorStep,
  drawUnits,
  drawMl,
  exceeds = false,
  height = 300,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ target: 0, current: 0, exceeded: false });
  const [failed, setFailed] = useState(false);

  const ratio = maxUnits > 0 ? Math.min(1, Math.max(0, drawUnits / maxUnits)) : 0;
  stateRef.current.target = ratio;
  stateRef.current.exceeded = exceeds;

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
        camera.position.set(0, 0.1, 10.1);
        camera.lookAt(0, -0.05, 0);

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
        renderer.setClearColor(0xf8fafc, 1);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.domElement.style.display = 'block';
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        host.appendChild(renderer.domElement);

        const disposables: { dispose: () => void }[] = [];

        scene.add(new THREE.AmbientLight(0xffffff, 1.5));
        const key = new THREE.DirectionalLight(0xffffff, 2.6);
        key.position.set(3, 5, 6);
        scene.add(key);
        const rim = new THREE.DirectionalLight(0xdbeafe, 1.4);
        rim.position.set(-4, -1, 3);
        scene.add(rim);

        const track = <T extends { dispose: () => void }>(item: T): T => {
          disposables.push(item);
          return item;
        };

        const barrelLen = 3.2;
        const barrelR = 0.52;
        const innerR = 0.43;

        const glassMat = track(
          new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.32,
            roughness: 0.06,
            metalness: 0,
            clearcoat: 1,
            clearcoatRoughness: 0.08,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        const glass = new THREE.Mesh(
          track(new THREE.CylinderGeometry(barrelR, barrelR, barrelLen, 48, 1, true)),
          glassMat
        );
        glass.renderOrder = 2;
        scene.add(glass);

        const metalMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.65, roughness: 0.28 }));
        const capGeo = track(new THREE.TorusGeometry(barrelR + 0.005, 0.04, 16, 48));
        const topRing = new THREE.Mesh(capGeo, metalMat);
        topRing.rotation.x = Math.PI / 2;
        topRing.position.y = barrelLen / 2;
        scene.add(topRing);
        const bottomRing = new THREE.Mesh(capGeo, metalMat);
        bottomRing.rotation.x = Math.PI / 2;
        bottomRing.position.y = -barrelLen / 2;
        scene.add(bottomRing);

        const hubMat = track(new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.4, metalness: 0.1 }));
        const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.11, 0.36, 28)), hubMat);
        hub.position.y = 1.78;
        scene.add(hub);

        const needleMat = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.2 }));
        const needle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.007, 1.0, 12)), needleMat);
        needle.position.y = 2.46;
        scene.add(needle);

        const labelTex = buildTickTexture(THREE, maxUnits, majorStep, minorStep);
        if (labelTex) {
          track(labelTex);
          const labelMat = track(
            new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false })
          );
          const label = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 3.06), labelMat);
          label.position.set(0, 0, 0.535);
          label.renderOrder = 4;
          scene.add(label);
        }

        const shadowMat = track(new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
        const shadow = new THREE.Mesh(track(new THREE.CircleGeometry(1.15, 48)), shadowMat);
        shadow.rotation.x = -Math.PI / 2;
        shadow.scale.set(0.42, 1, 1);
        shadow.position.set(0, -3.28, 0);
        scene.add(shadow);

        const liquidMat = track(
          new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.32, metalness: 0.05 })
        );
        const liquid = new THREE.Mesh(track(new THREE.CylinderGeometry(innerR, innerR, 1, 36)), liquidMat);
        scene.add(liquid);

        const rubberMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 }));
        const stopper = new THREE.Mesh(track(new THREE.CylinderGeometry(innerR + 0.018, innerR + 0.018, 0.3, 32)), rubberMat);
        scene.add(stopper);

        const rodMat = track(new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.5, metalness: 0.05 }));
        const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.1, 1, 20)), rodMat);
        scene.add(rod);

        const slateMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 }));
        const thumb = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.16, 0.56)), slateMat);
        scene.add(thumb);

        const flange = new THREE.Mesh(track(new THREE.BoxGeometry(1.35, 0.1, 0.62)), metalMat);
        flange.position.y = -barrelLen / 2 - 0.02;
        scene.add(flange);

        const usable = 3.06;
        const topY = 1.56;
        const padY = -2.5;

        const updateFill = (r: number) => {
          const clamped = Math.max(0, Math.min(1, r));
          const hLit = usable * clamped;
          liquid.visible = hLit > 0.02;
          liquid.scale.y = Math.max(0.001, hLit);
          liquid.position.y = topY - hLit / 2;
          const stopY = topY - hLit - 0.15;
          stopper.position.y = stopY;
          const rodTop = stopY - 0.15;
          const rodLen = Math.max(0.05, rodTop - padY);
          rod.scale.y = rodLen;
          rod.position.y = rodTop - rodLen / 2;
          thumb.position.y = padY;
        };

        stateRef.current.current = stateRef.current.target;
        updateFill(stateRef.current.current);

        const resize = () => {
          const w = host.clientWidth || 320;
          const h = host.clientHeight || 300;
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
          s.current += (s.target - s.current) * 0.14;
          updateFill(s.current);
          liquidMat.color.set(s.exceeded ? '#e11d48' : '#0d9488');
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
  }, [maxUnits, majorStep, minorStep]);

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
      aria-label={`3D syringe showing ${drawUnits.toFixed(1)} of ${maxUnits} units (${drawMl.toFixed(3)} mL)`}
      style={{ height }}
      className="w-full rounded-xl overflow-hidden bg-[#F8FAFC] border border-slate-200/70"
    />
  );
};

export default Syringe3D;
