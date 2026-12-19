// A 3D model on a media card: glTF/GLB, STL, OBJ and PLY, shown with three.js. Lives behind its own subpath
// (`jody-kit/media/model`) so three.js, an optional peer dependency, is never pulled in by the items bundle.
// It turns slowly; with `active` a pointer drag turns it. It draws only while on screen and frees everything on unmount.
import { useEffect, useRef, useState } from 'react';
import {
  Box3,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { PLYLoader } from 'three/examples/jsm/loaders/PLYLoader.js';
import { extOf, isSupportedModel } from './formats';

/** Visible strings with English defaults. */
export interface ModelViewLabels {
  /** Shown while the file loads (default `Loading the model…`). */
  loading?: string;
  /** Shown for a format the viewer cannot load (default `This format is not supported`). */
  unsupported?: string;
  /** Shown when the file fails to load or WebGL is missing (default `This model could not be shown`). */
  failed?: string;
  /** Hint under an idle model (default `Double-click to turn it`). */
  hint?: string;
}

export interface ModelViewProps {
  /** URL of the model file (made by the app; nothing is fetched except this URL). */
  url: string;
  /** File name; its extension picks the loader. */
  name: string;
  /** True once the user has double-clicked in: a drag turns the model. */
  active?: boolean;
  /** Called when the load finishes (`ready`) or fails (`unsupported`, `failed`). */
  onState?: (state: 'ready' | 'unsupported' | 'failed') => void;
  /** Visible strings. */
  labels?: ModelViewLabels;
  /** Extra classes on the root. */
  className?: string;
}

const matOf = () => new MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.55, metalness: 0.1 });

function load(url: string, ext: string): Promise<Object3D> {
  return new Promise((res, rej) => {
    if (ext === 'glb' || ext === 'gltf') new GLTFLoader().load(url, (g) => res(g.scene), undefined, rej);
    else if (ext === 'stl')
      new STLLoader().load(url, (geo: BufferGeometry) => res(new Mesh(geo, matOf())), undefined, rej);
    else if (ext === 'ply')
      new PLYLoader().load(
        url,
        (geo: BufferGeometry) => {
          geo.computeVertexNormals();
          res(new Mesh(geo, geo.hasAttribute('color') ? new MeshStandardMaterial({ vertexColors: true }) : matOf()));
        },
        undefined,
        rej,
      );
    else if (ext === 'obj')
      new OBJLoader().load(
        url,
        (o) => {
          o.traverse((c) => {
            const m = c as Mesh;
            if (m.isMesh && !(m.material as MeshStandardMaterial | undefined)?.map) m.material = matOf();
          });
          res(o);
        },
        undefined,
        rej,
      );
    else rej(new Error('unsupported'));
  });
}

/** Turntable viewer for a 3D model file. Fill its parent; give the parent a size. */
export function ModelView({ url, name, active = false, onState, labels, className }: ModelViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const supported = isSupportedModel(name);
  const [state, setState] = useState<'loading' | 'ready' | 'unsupported' | 'failed'>(
    supported ? 'loading' : 'unsupported',
  );
  const activeRef = useRef(active);
  activeRef.current = active;
  const onStateRef = useRef(onState);
  onStateRef.current = onState;
  const L = {
    loading: 'Loading the model…',
    unsupported: 'This format is not supported',
    failed: 'This model could not be shown',
    hint: 'Double-click to turn it',
    ...labels,
  };

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (!supported) {
      setState('unsupported');
      onStateRef.current?.('unsupported');
      return;
    }
    setState('loading');
    let stop = false;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch {
      setState('failed');
      onStateRef.current?.('failed');
      return;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = SRGBColorSpace;
    el.append(renderer.domElement);
    const scene = new Scene();
    scene.add(new HemisphereLight(0xffffff, 0x8a8f99, 2.2));
    const sun = new DirectionalLight(0xffffff, 2.4);
    sun.position.set(3, 5, 4);
    scene.add(sun);
    const cam = new PerspectiveCamera(35, 1, 0.01, 100);
    cam.position.set(0, 0.35, 3.1);
    cam.lookAt(0, 0, 0);
    const pivot = new Group();
    scene.add(pivot);
    const size = () => {
      const r = el.getBoundingClientRect();
      const w = Math.max(1, Math.round(el.clientWidth || r.width));
      const h = Math.max(1, Math.round(el.clientHeight || r.height));
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    let seen = true;
    const io = new IntersectionObserver(([e]) => {
      seen = !!e?.isIntersecting;
    });
    io.observe(el);
    let ry = 0.6;
    let rx = 0.2;
    let drag: { x: number; y: number; ry: number; rx: number } | null = null;
    const down = (e: PointerEvent) => {
      if (!activeRef.current) return;
      e.stopPropagation();
      drag = { x: e.clientX, y: e.clientY, ry, rx };
      el.setPointerCapture?.(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      ry = drag.ry + (e.clientX - drag.x) * 0.01;
      rx = Math.max(-1.2, Math.min(1.2, drag.rx + (e.clientY - drag.y) * 0.01));
    };
    const up = () => {
      drag = null;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    let raf = 0;
    const tick = () => {
      if (stop) return;
      raf = requestAnimationFrame(tick);
      if (!seen) return;
      if (!drag) ry += 0.004;
      pivot.rotation.set(rx, ry, 0);
      renderer.render(scene, cam);
    };
    load(url, extOf(name))
      .then((obj) => {
        if (stop) return;
        const box = new Box3().setFromObject(obj);
        const c = box.getCenter(new Vector3());
        const s = box.getSize(new Vector3()).length() || 1;
        obj.position.sub(c);
        const wrap = new Group();
        wrap.add(obj);
        wrap.scale.setScalar(2 / s);
        pivot.add(wrap);
        setState('ready');
        onStateRef.current?.('ready');
        tick();
      })
      .catch(() => {
        if (stop) return;
        setState('failed');
        onStateRef.current?.('failed');
      });
    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose?.();
        const mat = m.material as Material | Material[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose?.());
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [url, name, supported]);

  const note = 'absolute inset-0 grid place-items-center px-4 text-center text-[12.5px] text-[color:var(--mute)]';
  return (
    <div data-jk="model-view" data-state={state} className={['jk-model', className].filter(Boolean).join(' ')}>
      <div
        ref={host}
        data-jk-part="canvas"
        data-nodrag={active ? '' : undefined}
        className={`h-full w-full ${active ? 'cursor-grab' : ''}`}
      />
      {state === 'loading' && (
        <span role="status" className={note}>
          {L.loading}
        </span>
      )}
      {state === 'unsupported' && (
        <span role="alert" className={note}>
          {L.unsupported}
        </span>
      )}
      {state === 'failed' && (
        <span role="alert" className={note}>
          {L.failed}
        </span>
      )}
      {state === 'ready' && !active && <span className="jk-model-hint">{L.hint}</span>}
    </div>
  );
}
