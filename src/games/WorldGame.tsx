import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const MODEL_GROUPS = {
  vehicles: [
    'Police Car.glb',
    'SUV.glb',
    'Van.glb',
    'Car.glb',
    'Car-ungqkUtRU.glb',
    'Sports Car.glb',
    'Sports Car-Gzj704DXdr.glb',
    'Bus.glb',
    'Pickup Truck.glb',
    'Motorcycle.glb',
    'Bicycle.glb',
  ],
  buildings: [
    'Big Building.glb',
    'Brown Building.glb',
    'Building Green.glb',
    'Building Red.glb',
    'Building Red Corner.glb',
    'Pizza Corner.glb',
    'Greenhouse.glb',
    'Gb Blank.glb',
    'RB Blank.glb',
    'Roof Exit.glb',
    'Fire Exit.glb',
  ],
  roadAndTraffic: [
    'Road Bits.glb',
    'Traffic Light.glb',
    'Stop sign.glb',
    'Bus Stop.glb',
    'Bus stop sign.glb',
    'Manhole Cover.glb',
    'Floor Hole.glb',
    'Cone.glb',
    'Power Box.glb',
    'Fire hydrant.glb',
  ],
  characters: [
    'Man.glb',
    'Animated Woman.glb',
    'Animated Woman nRTV9nxS.glb',
    'Animated Woman sJqzTUBHL.glb',
  ],
  natureAndProps: [
    'Tree.glb',
    'Planter & Bushes.glb',
    'Flower Pot.glb',
    'Flower Pot-Kgt962WeKc.glb',
    'Bench.glb',
    'ATM.glb',
    'Mailbox.glb',
    'Billboard.glb',
    'Air conditioner.glb',
    'Washing Line.glb',
    'Fence.glb',
    'Fence End.glb',
    'Fence Piece.glb',
    'Dumpster.glb',
    'Trash Can.glb',
    'trah bag grey.glb',
    'Debris Papers.glb',
    'Box.glb',
    'Rock band poster.glb',
    'Yellow Post-it.glb',
    'Adventure.glb',
  ],
} as const;

type GroupKey = keyof typeof MODEL_GROUPS;
type GameMode = 'Open' | 'Driving' | 'Adventure' | 'Superhero' | 'Island' | 'Business' | 'Racing';

const GAME_MODES: Array<{ id: GameMode; label: string; subtitle: string }> = [
  { id: 'Open', label: 'Open World', subtitle: 'शहर में घूमो या गाड़ी चलाओ' },
  { id: 'Driving', label: 'Driving', subtitle: 'पुलिस कार और ट्रैफ़िक टेस्ट' },
  { id: 'Adventure', label: 'Adventure', subtitle: 'सड़क, पेड़ और प्रॉप्स एक्सप्लोर' },
  { id: 'Superhero', label: 'Superhero', subtitle: 'ऊँचा कैमरा और फ़्री रोम' },
  { id: 'Island', label: 'Island', subtitle: 'बाहरी ज़ोन और व्यू' },
  { id: 'Business', label: 'Business', subtitle: 'इमारतें और सिटी ब्लॉक' },
  { id: 'Racing', label: 'Racing', subtitle: 'स्पोर्ट्स कार स्पीड मोड' },
];

const GROUP_CONFIG: Record<
  GroupKey,
  { size: number; spacing: number; startX: number; startZ: number; yOffset?: number }
> = {
  roadAndTraffic: { size: 90, spacing: 18, startX: 0, startZ: 0 },
  vehicles: { size: 3.6, spacing: 8, startX: -26, startZ: 14 },
  buildings: { size: 22, spacing: 26, startX: -42, startZ: -38 },
  characters: { size: 2.1, spacing: 4, startX: -8, startZ: 11 },
  natureAndProps: { size: 4.5, spacing: 8, startX: 20, startZ: -24 },
};

export async function loadGroupedModels(
  files: string[],
  placeFn: (
    file: string,
    size: number,
    pos: [number, number, number],
    rotY?: number
  ) => Promise<void>
) {
  const fileSet = new Set(files);

  for (const groupKey of Object.keys(MODEL_GROUPS) as GroupKey[]) {
    const cfg = GROUP_CONFIG[groupKey];
    const list = MODEL_GROUPS[groupKey].filter((name) => fileSet.has(name));

    let i = 0;
    for (const file of list) {
      if (file === 'Road Bits.glb') {
        await placeFn(file, cfg.size, [0, 0, 0], 0);
        continue;
      }
      if (file === 'Police Car.glb') {
        await placeFn(file, 3.6, [0, 0, 5], 0);
        continue;
      }
      if (file === 'Fire hydrant.glb') {
        await placeFn(file, 2.0, [5.5, 0, 8], 0);
        continue;
      }
      if (file === 'Stop sign.glb') {
        await placeFn(file, 3.2, [6.5, 0, 2], 0);
        continue;
      }
      if (file === 'Traffic Light.glb') {
        await placeFn(file, 6.2, [7.5, 0, -4], 0);
        continue;
      }
      if (file === 'Power Box.glb') {
        await placeFn(file, 2.8, [9.5, 0, -10], 0);
        continue;
      }

      const col = i % 4;
      const row = Math.floor(i / 4);
      const x = cfg.startX + col * cfg.spacing;
      const z = cfg.startZ + row * cfg.spacing;
      const rotY = groupKey === 'buildings' ? (col % 2 === 0 ? 0 : Math.PI / 2) : 0;

      try {
        await placeFn(file, cfg.size, [x, cfg.yOffset ?? 0, z], rotY);
      } catch {
        // किसी एक मॉडल में दिक्कत आए तो बाक़ी ग्रुप न रुकें
      }
      i++;
    }
  }
}

interface WorldGameProps {
  onExit?: () => void;
}

export default function WorldGame({ onExit }: WorldGameProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const playerCarRef = useRef<THREE.Object3D | null>(null);

  const [isOpen, setIsOpen] = useState(true);
  const [mode, setMode] = useState<GameMode>('Open');
  const [loading, setLoading] = useState(true);
  const [loadedCount, setLoadedCount] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [camLabel, setCamLabel] = useState<'Third' | 'Top'>('Third');

  const handleClose = () => {
    setIsOpen(false);
    if (onExit) onExit();
  };

  const applyModeCamera = (nextMode: GameMode) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    const car = playerCarRef.current;
    if (!cam || !ctrl) return;

    const base = car ? car.position : new THREE.Vector3(0, 0, 5);
    if (nextMode === 'Superhero' || nextMode === 'Island') {
      cam.position.set(base.x + 28, base.y + 24, base.z + 32);
      setCamLabel('Top');
    } else if (nextMode === 'Racing') {
      cam.position.set(base.x + 9, base.y + 5, base.z + 14);
      setCamLabel('Third');
    } else {
      cam.position.set(base.x + 14, base.y + 9, base.z + 19);
      setCamLabel('Third');
    }
    ctrl.target.set(base.x, base.y + 1.5, base.z);
    ctrl.update();
  };

  useEffect(() => {
    applyModeCamera(mode);
  }, [mode]);

  useEffect(() => {
    if (!isOpen) return;
    const container = mountRef.current;
    if (!container) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1f2b3a);
    scene.fog = new THREE.FogExp2(0x1f2b3a, 0.006);

    const camera = new THREE.PerspectiveCamera(
      60,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      3000
    );
    camera.position.set(14, 9, 24);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x9bb7d4);
    const envLight = new THREE.DirectionalLight(0xffffff, 3);
    envLight.position.set(10, 20, 10);
    envScene.add(envLight);
    scene.environment = pmrem.fromScene(envScene).texture;
    pmrem.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(0, 1.5, 5);
    controlsRef.current = controls;

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x2a3647, 1.35);
    scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xfff4e0, 2.5);
    dirLight.position.set(30, 50, 25);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    scene.add(dirLight);

    const loader = new GLTFLoader();
    let disposed = false;
    let count = 0;

    const normalizeAndPlace = (
      obj: THREE.Object3D,
      targetSize: number,
      pos: [number, number, number],
      rotY = 0
    ) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
      });

      const box = new THREE.Box3().setFromObject(obj);
      const size = new THREE.Vector3();
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      obj.scale.setScalar(targetSize / maxDim);

      box.setFromObject(obj);
      obj.position.set(pos[0], -box.min.y + pos[1], pos[2]);
      obj.rotation.y = rotY;
    };

    (async () => {
      setLoading(true);
      let basePath = '/';
      let allowedFiles: string[] | null = null;

      try {
        const res = await fetch('/models.json');
        if (res.ok) {
          const data = await res.json();
          if (typeof data.basePath === 'string' && data.basePath.length > 0) {
            basePath = data.basePath.endsWith('/') ? data.basePath : `${data.basePath}/`;
          }
          if (Array.isArray(data.files)) allowedFiles = data.files;
        }
      } catch {
        // models.json न मिले तो डिफ़ॉल्ट ग्रुप लिस्ट
      }

      const placeFile = async (
        file: string,
        size: number,
        pos: [number, number, number],
        rotY = 0
      ) => {
        if (disposed) return;
        const gltf = await loader.loadAsync(`${basePath}${encodeURIComponent(file)}`);
        if (disposed) return;
        normalizeAndPlace(gltf.scene, size, pos, rotY);
        scene.add(gltf.scene);
        if (file === 'Police Car.glb') {
          playerCarRef.current = gltf.scene;
          controls.target.set(gltf.scene.position.x, gltf.scene.position.y + 1.5, gltf.scene.position.z);
        }
        count += 1;
        setLoadedCount(count);
        if (count === 1) setLoading(false);
      };

      const fallbackFiles = Object.values(MODEL_GROUPS).flat();
      await loadGroupedModels(allowedFiles ?? fallbackFiles, placeFile);
      if (!disposed) setLoading(false);
    })();

    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let lastSpeedUpdate = 0;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const keys = keysRef.current;
      const car = playerCarRef.current;
      const step = mode === 'Racing' ? 0.36 : 0.18;
      let moving = false;

      if (car) {
        if (keys['w'] || keys['arrowup']) {
          car.translateZ(-step);
          moving = true;
        }
        if (keys['s'] || keys['arrowdown']) {
          car.translateZ(step);
          moving = true;
        }
        if (keys['a'] || keys['arrowleft']) {
          car.rotation.y += 0.035;
        }
        if (keys['d'] || keys['arrowright']) {
          car.rotation.y -= 0.035;
        }
      }

      if (now - lastSpeedUpdate > 140) {
        lastSpeedUpdate = now;
        setSpeedKmh(moving ? (mode === 'Racing' ? 118 : 54) : 0);
      }

      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(container.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      document.body.style.overflow = prevOverflow;
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [isOpen, mode]);

  if (!isOpen) return null;

  const currentModeInfo = GAME_MODES.find((m) => m.id === mode) ?? GAME_MODES[0];

  const setHold = (key: string, active: boolean) => {
    keysRef.current[key] = active;
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: '#0b1017',
        color: '#fff',
        display: 'flex',
        flexDirection: 'column',
        touchAction: 'none',
      }}
    >
      {/* Top Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px',
          background: 'rgba(13, 19, 28, 0.94)',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={handleClose}
            style={{
              background: '#1e293b',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: 8,
              padding: '6px 10px',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            ← बाहर
          </button>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>GRB 7 IN 1 WORLD</div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>
              {currentModeInfo.label} • {loadedCount} models
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            style={{
              background: '#0f172a',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: 999,
              padding: '5px 10px',
              fontSize: 12,
            }}
          >
            {speedKmh} km/h
          </span>
          <button
            onClick={handleClose}
            aria-label="Close Game"
            style={{
              background: '#dc2626',
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              width: 34,
              height: 34,
              fontSize: 18,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            ×
          </button>
        </div>
      </div>

      {/* Sub-header & Camera Controls */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 14px',
          background: 'rgba(15, 23, 42, 0.85)',
          fontSize: 12,
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <strong>{currentModeInfo.label}</strong> —{' '}
          <span style={{ color: '#cbd5e1' }}>{currentModeInfo.subtitle}</span>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            onClick={() => {
              const cam = cameraRef.current;
              if (!cam) return;
              if (camLabel === 'Third') {
                cam.position.set(0, 32, 24);
                setCamLabel('Top');
              } else {
                cam.position.set(14, 9, 24);
                setCamLabel('Third');
              }
            }}
            style={{
              background: '#1e293b',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: 6,
              padding: '4px 9px',
              cursor: 'pointer',
            }}
          >
            {camLabel} View
          </button>
        </div>
      </div>

      {/* 3D Canvas */}
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        <div ref={mountRef} style={{ width: '100%', height: '100%' }} />

        {loading && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(11, 16, 23, 0.85)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 700 }}>GRB 7-in-1 World लोड हो रहा है...</div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>Loaded: {loadedCount} models</div>
          </div>
        )}

        {/* Mobile Touch Controls */}
        <div
          style={{
            position: 'absolute',
            left: 14,
            bottom: 14,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 46px)',
            gap: 6,
          }}
        >
          <div />
          <button
            onPointerDown={() => setHold('w', true)}
            onPointerUp={() => setHold('w', false)}
            onPointerLeave={() => setHold('w', false)}
            style={padBtnStyle}
          >
            ▲
          </button>
          <div />
          <button
            onPointerDown={() => setHold('a', true)}
            onPointerUp={() => setHold('a', false)}
            onPointerLeave={() => setHold('a', false)}
            style={padBtnStyle}
          >
            ◀
          </button>
          <button
            onPointerDown={() => setHold('s', true)}
            onPointerUp={() => setHold('s', false)}
            onPointerLeave={() => setHold('s', false)}
            style={padBtnStyle}
          >
            ▼
          </button>
          <button
            onPointerDown={() => setHold('d', true)}
            onPointerUp={() => setHold('d', false)}
            onPointerLeave={() => setHold('d', false)}
            style={padBtnStyle}
          >
            ▶
          </button>
        </div>
      </div>

      {/* Bottom 7 Modes Bar */}
      <div
        style={{
          display: 'flex',
          overflowX: 'auto',
          gap: 6,
          padding: '8px 10px',
          background: '#0d131c',
          borderTop: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        {GAME_MODES.map((m) => {
          const active = m.id === mode;
          return (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              style={{
                flex: '0 0 auto',
                padding: '7px 12px',
                borderRadius: 8,
                border: active ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.12)',
                background: active ? '#0284c7' : '#1e293b',
                color: '#fff',
                fontSize: 12,
                fontWeight: active ? 700 : 500,
                cursor: 'pointer',
              }}
            >
              {m.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const padBtnStyle: React.CSSProperties = {
  width: 46,
  height: 46,
  borderRadius: 10,
  border: '1px solid rgba(255,255,255,0.2)',
  background: 'rgba(15, 23, 42, 0.85)',
  color: '#fff',
  fontSize: 16,
  cursor: 'pointer',
};
