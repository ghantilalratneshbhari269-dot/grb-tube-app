import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const MODEL_GROUPS = {
  roadCore: ['Road Bits.glb', 'Police Car.glb'],
  vehicles: [
    'Sports Car.glb',
    'Sports Car-Gzj704DXdr.glb',
    'Car.glb',
    'Car-ungqkUtRU.glb',
    'SUV.glb',
    'Van.glb',
    'Bus.glb',
    'Pickup Truck.glb',
    'Motorcycle.glb',
    'Bicycle.glb',
  ],
  roadAndTraffic: [
    'Traffic Light.glb',
    'Stop sign.glb',
    'Bus Stop.glb',
    'Bus stop sign.glb',
    'Fire hydrant.glb',
    'Power Box.glb',
    'Cone.glb',
    'Manhole Cover.glb',
  ],
  buildings: [
    'Big Building.glb',
    'Brown Building.glb',
    'Building Green.glb',
    'Building Red.glb',
    'Building Red Corner.glb',
    'Pizza Corner.glb',
    'Greenhouse.glb',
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
  specialYard: [
    'Roof Exit.glb',
    'Fire Exit.glb',
    'Air conditioner.glb',
    'Washing Line.glb',
    'Floor Hole.glb',
    'Gb Blank.glb',
    'RB Blank.glb',
  ],
} as const;

type GroupKey = keyof typeof MODEL_GROUPS;
type GameMode = 'Open' | 'Driving' | 'Adventure' | 'Superhero' | 'Island' | 'Business' | 'Racing';

const GAME_MODES: Array<{ id: GameMode; label: string; subtitle: string }> = [
  { id: 'Open', label: 'Open World', subtitle: 'शहर में घूमो या गाड़ी चलाओ' },
  { id: 'Driving', label: 'Driving', subtitle: 'पुलिस कार और ट्रैफ़िक लेन' },
  { id: 'Adventure', label: 'Adventure', subtitle: 'सड़क, पेड़ और प्रॉप्स एक्सप्लोर' },
  { id: 'Superhero', label: 'Superhero', subtitle: 'ऊँचा कैमरा और फ़्री रोम' },
  { id: 'Island', label: 'Island', subtitle: 'बाहरी ज़ोन और व्यू' },
  { id: 'Business', label: 'Business', subtitle: 'इमारतें और सिटी ब्लॉक' },
  { id: 'Racing', label: 'Racing', subtitle: 'स्पोर्ट्स कार स्पीड मोड' },
];

const MODEL_SIZE_OVERRIDES: Record<string, number> = {
  'Road Bits.glb': 160,
  'Police Car.glb': 4.2,
  'Sports Car.glb': 4.2,
  'Sports Car-Gzj704DXdr.glb': 4.2,
  'Car.glb': 4.0,
  'Car-ungqkUtRU.glb': 4.0,
  'SUV.glb': 4.5,
  'Van.glb': 5.0,
  'Bus.glb': 10.5,
  'Pickup Truck.glb': 5.2,
  'Motorcycle.glb': 2.2,
  'Bicycle.glb': 1.8,
  'Traffic Light.glb': 6.5,
  'Stop sign.glb': 3.2,
  'Bus Stop.glb': 5.5,
  'Bus stop sign.glb': 3.2,
  'Fire hydrant.glb': 1.4,
  'Power Box.glb': 2.2,
  'Cone.glb': 1.0,
  'Manhole Cover.glb': 1.4,
  'Big Building.glb': 34,
  'Brown Building.glb': 28,
  'Building Green.glb': 26,
  'Building Red.glb': 26,
  'Building Red Corner.glb': 28,
  'Pizza Corner.glb': 22,
  'Greenhouse.glb': 18,
  'Tree.glb': 12,
  'Planter & Bushes.glb': 5.5,
  'Bench.glb': 2.4,
  'Billboard.glb': 9,
  'Fence.glb': 6,
  'Fence End.glb': 3,
  'Fence Piece.glb': 4,
  'Dumpster.glb': 3.8,
  'Trash Can.glb': 1.5,
  'trah bag grey.glb': 1.2,
  'Roof Exit.glb': 6,
  'Fire Exit.glb': 6,
  'Floor Hole.glb': 4,
};

function computeLayout(groupKey: GroupKey, file: string, index: number): {
  size: number;
  pos: [number, number, number];
  rotY: number;
} {
  const size = MODEL_SIZE_OVERRIDES[file] ?? 3.2;

  if (file === 'Road Bits.glb') {
    return { size, pos: [0, 0, 0], rotY: 0 };
  }
  if (file === 'Police Car.glb') {
    return { size, pos: [0, 0, 12], rotY: 0 };
  }

  switch (groupKey) {
    case 'vehicles': {
      const laneX = index % 2 === 0 ? -7.5 : 7.5;
      const z = -12 - Math.floor(index / 2) * 18;
      return { size, pos: [laneX, 0, z], rotY: 0 };
    }
    case 'roadAndTraffic': {
      const sideX = index % 2 === 0 ? -15 : 15;
      const z = 24 - Math.floor(index / 2) * 16;
      return { size, pos: [sideX, 0, z], rotY: index % 2 === 0 ? Math.PI / 2 : -Math.PI / 2 };
    }
    case 'buildings': {
      const col = index % 4;
      const row = Math.floor(index / 4);
      const x = -85 + col * 58;
      const z = -65 - row * 60;
      return { size, pos: [x, 0, z], rotY: 0 };
    }
    case 'characters': {
      const x = -18 - (index % 2) * 4;
      const z = 18 + Math.floor(index / 2) * 5;
      return { size: 2.0, pos: [x, 0, z], rotY: Math.PI / 2 };
    }
    case 'natureAndProps': {
      const col = index % 5;
      const row = Math.floor(index / 5);
      const x = 32 + col * 11;
      const z = -45 + row * 14;
      return { size, pos: [x, 0, z], rotY: 0 };
    }
    case 'specialYard': {
      const col = index % 4;
      const row = Math.floor(index / 4);
      return { size, pos: [125 + col * 14, 0, -125 - row * 14], rotY: 0 };
    }
    default:
      return { size, pos: [0, 0, 0], rotY: 0 };
  }
}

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
  const placed = new Set<string>();

  for (const groupKey of Object.keys(MODEL_GROUPS) as GroupKey[]) {
    const list = MODEL_GROUPS[groupKey].filter((name) => fileSet.has(name));
    let i = 0;
    for (const file of list) {
      if (placed.has(file)) continue;
      placed.add(file);
      const layout = computeLayout(groupKey, file, i);
      try {
        await placeFn(file, layout.size, layout.pos, layout.rotY);
      } catch {
        // किसी एक मॉडल में दिक्कत आए तो बाक़ी सीन न रुके
      }
      i++;
    }
  }

  // models.json में यदि कोई अतिरिक्त फ़ाइल बची हो तो उसे भी साइड यार्ड में रखें
  let extraIdx = 0;
  for (const file of files) {
    if (placed.has(file)) continue;
    const col = extraIdx % 4;
    const row = Math.floor(extraIdx / 4);
    try {
      await placeFn(file, 3.0, [160 + col * 12, 0, -160 - row * 12], 0);
    } catch {
      // ignore
    }
    extraIdx++;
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

    const base = car ? car.position : new THREE.Vector3(0, 0, 12);
    if (nextMode === 'Superhero' || nextMode === 'Island') {
      cam.position.set(base.x + 28, base.y + 30, base.z + 36);
      setCamLabel('Top');
    } else if (nextMode === 'Racing') {
      cam.position.set(base.x + 6, base.y + 4.5, base.z + 13);
      setCamLabel('Third');
    } else if (nextMode === 'Business') {
      cam.position.set(base.x - 45, base.y + 38, base.z - 55);
      setCamLabel('Top');
    } else {
      cam.position.set(base.x + 11, base.y + 7.5, base.z + 18);
      setCamLabel('Third');
    }
    ctrl.target.set(base.x, base.y + 1.5, base.z - 6);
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
    scene.background = new THREE.Color(0x233245);
    scene.fog = new THREE.FogExp2(0x233245, 0.0035);

    const camera = new THREE.PerspectiveCamera(
      60,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.2,
      4000
    );
    camera.position.set(11, 7.5, 30);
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
    controls.target.set(0, 1.5, 6);
    controlsRef.current = controls;

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x2a3647, 1.35));
    const dirLight = new THREE.DirectionalLight(0xfff4e0, 2.5);
    dirLight.position.set(40, 70, 35);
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
        // fallback list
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
          applyModeCamera(mode);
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
      const step = mode === 'Racing' ? 0.42 : 0.2;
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
        setSpeedKmh(moving ? (mode === 'Racing' ? 132 : 58) : 0);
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
        <button
          onClick={() => {
            const cam = cameraRef.current;
            if (!cam) return;
            if (camLabel === 'Third') {
              cam.position.set(0, 46, 36);
              setCamLabel('Top');
            } else {
              cam.position.set(11, 7.5, 30);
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
