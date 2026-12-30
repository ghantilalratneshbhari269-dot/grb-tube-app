import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const MODEL_GROUPS = {
  roadCore: ['Road Bits.glb'],
  vehicles: [
    'Police Car.glb',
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

const GAME_MODES: Array<{
  id: GameMode;
  label: string;
  subtitle: string;
  defaultCar: string;
  bg: number;
  fogDensity: number;
  camHeight: number;
  camDist: number;
  speedStep: number;
  topSpeedKmh: number;
  groups: GroupKey[];
}> = [
  {
    id: 'Open',
    label: 'Open World',
    subtitle: 'पूरी दुनिया और कोई भी गाड़ी',
    defaultCar: 'Car.glb',
    bg: 0x1b2636,
    fogDensity: 0.004,
    camHeight: 8.5,
    camDist: 16,
    speedStep: 0.28,
    topSpeedKmh: 75,
    groups: ['roadCore', 'vehicles', 'roadAndTraffic', 'buildings', 'characters', 'natureAndProps'],
  },
  {
    id: 'Driving',
    label: 'Driving',
    subtitle: 'पुलिस कार और ट्रैफ़िक लेन',
    defaultCar: 'Police Car.glb',
    bg: 0x162231,
    fogDensity: 0.0045,
    camHeight: 7.5,
    camDist: 15,
    speedStep: 0.3,
    topSpeedKmh: 85,
    groups: ['roadCore', 'vehicles', 'roadAndTraffic', 'characters'],
  },
  {
    id: 'Adventure',
    label: 'Adventure',
    subtitle: 'SUV/ऑफ़-रोड और प्रॉप्स',
    defaultCar: 'SUV.glb',
    bg: 0x263228,
    fogDensity: 0.005,
    camHeight: 9.5,
    camDist: 18,
    speedStep: 0.26,
    topSpeedKmh: 70,
    groups: ['roadCore', 'vehicles', 'natureAndProps', 'characters', 'specialYard'],
  },
  {
    id: 'Superhero',
    label: 'Superhero',
    subtitle: 'ऊँचा कैमरा और फ़्री रोम',
    defaultCar: 'Motorcycle.glb',
    bg: 0x2c1d3d,
    fogDensity: 0.0025,
    camHeight: 28,
    camDist: 34,
    speedStep: 0.45,
    topSpeedKmh: 160,
    groups: ['roadCore', 'vehicles', 'buildings', 'roadAndTraffic', 'natureAndProps'],
  },
  {
    id: 'Island',
    label: 'Island',
    subtitle: 'खुला नज़ारा और हरियाली',
    defaultCar: 'Bicycle.glb',
    bg: 0x183a4a,
    fogDensity: 0.002,
    camHeight: 22,
    camDist: 30,
    speedStep: 0.18,
    topSpeedKmh: 38,
    groups: ['roadCore', 'natureAndProps', 'vehicles', 'characters'],
  },
  {
    id: 'Business',
    label: 'Business',
    subtitle: 'शहर की इमारतें और वैन',
    defaultCar: 'Van.glb',
    bg: 0x252932,
    fogDensity: 0.004,
    camHeight: 16,
    camDist: 26,
    speedStep: 0.24,
    topSpeedKmh: 65,
    groups: ['roadCore', 'buildings', 'vehicles', 'roadAndTraffic', 'specialYard'],
  },
  {
    id: 'Racing',
    label: 'Racing',
    subtitle: 'स्पोर्ट्स कार हाई-स्पीड',
    defaultCar: 'Sports Car.glb',
    bg: 0x2b1719,
    fogDensity: 0.003,
    camHeight: 6.2,
    camDist: 13,
    speedStep: 0.56,
    topSpeedKmh: 210,
    groups: ['roadCore', 'vehicles', 'roadAndTraffic'],
  },
];

const MODEL_SIZE_OVERRIDES: Record<string, number> = {
  'Road Bits.glb': 110,
  'Police Car.glb': 5.2,
  'Sports Car.glb': 4.8,
  'Sports Car-Gzj704DXdr.glb': 4.8,
  'Car.glb': 4.6,
  'Car-ungqkUtRU.glb': 4.6,
  'SUV.glb': 5.0,
  'Van.glb': 5.4,
  'Bus.glb': 10.5,
  'Pickup Truck.glb': 5.6,
  'Motorcycle.glb': 2.5,
  'Bicycle.glb': 2.0,
  'Big Building.glb': 26,
  'Brown Building.glb': 22,
  'Building Green.glb': 22,
  'Building Red.glb': 22,
  'Building Red Corner.glb': 24,
  'Pizza Corner.glb': 18,
  'Greenhouse.glb': 14,
  'Tree.glb': 11,
};

function computeLayout(groupKey: GroupKey, file: string, index: number): {
  size: number;
  pos: [number, number, number];
  rotY: number;
} {
  const size = MODEL_SIZE_OVERRIDES[file] ?? 3.0;
  if (file === 'Road Bits.glb') return { size, pos: [0, 0, 0], rotY: 0 };

  switch (groupKey) {
    case 'vehicles':
      return { size, pos: [index % 2 === 0 ? -6.5 : 6.5, 0.05, 10 - Math.floor(index / 2) * 11], rotY: 0 };
    case 'roadAndTraffic':
      return { size, pos: [index % 2 === 0 ? -12.5 : 12.5, 0.05, 18 - Math.floor(index / 2) * 12], rotY: 0 };
    case 'buildings':
      return { size, pos: [-48 + (index % 4) * 32, 0, -34 - Math.floor(index / 4) * 34], rotY: 0 };
    case 'characters':
      return { size: 2.2, pos: [-14 - (index % 2) * 3, 0.05, 14 + Math.floor(index / 2) * 4], rotY: 0 };
    case 'natureAndProps':
      return { size, pos: [20 + (index % 4) * 8, 0.05, -24 + Math.floor(index / 4) * 9], rotY: 0 };
    case 'specialYard':
      return { size, pos: [85 + (index % 4) * 10, 0, -85 - Math.floor(index / 4) * 10], rotY: 0 };
    default:
      return { size, pos: [0, 0, 0], rotY: 0 };
  }
}

interface WorldGameProps {
  onExit?: () => void;
}

export default function WorldGame({ onExit }: WorldGameProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const sceneRef = useRef<THREE.Scene | null>(null);
  const fogRef = useRef<THREE.FogExp2 | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const loadedObjectsRef = useRef>(new Map());
  const followCarRef = useRef(true);

  const [isOpen, setIsOpen] = useState(true);
  const [mode, setMode] = useState<GameMode>('Open');
  const [selectedCar, setSelectedCar] = useState<string>('Car.glb');
  const [availableCars, setAvailableCars] = useState<string[]>([...MODEL_GROUPS.vehicles]);
  const [loading, setLoading] = useState(true);
  const [loadedCount, setLoadedCount] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [followCam, setFollowCam] = useState(true);

  const modeRef = useRef<GameMode>(mode);
  const selectedCarRef = useRef<string>(selectedCar);
  modeRef.current = mode;
  selectedCarRef.current = selectedCar;

  const currentModeInfo = GAME_MODES.find((m) => m.id === mode) ?? GAME_MODES[0];

  const applyModeVisuals = (nextMode: GameMode) => {
    const info = GAME_MODES.find((m) => m.id === nextMode) ?? GAME_MODES[0];
    const allowed = new Set<GroupKey>(info.groups);

    loadedObjectsRef.current.forEach(({ obj, group }) => {
      obj.visible = allowed.has(group);
    });

    if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color(info.bg);
    }
    if (fogRef.current) {
      fogRef.current.color.setHex(info.bg);
      fogRef.current.density = info.fogDensity;
    }

    const carEntry = loadedObjectsRef.current.get(selectedCarRef.current);
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (carEntry && cam && ctrl) {
      const p = carEntry.obj.position;
      cam.position.set(p.x, p.y + info.camHeight, p.z + info.camDist);
      ctrl.target.set(p.x, p.y + 1.5, p.z - 4);
      ctrl.update();
    }
  };

  const handleSelectMode = (nextMode: GameMode) => {
    const info = GAME_MODES.find((m) => m.id === nextMode) ?? GAME_MODES[0];
    setMode(nextMode);
    modeRef.current = nextMode;
    if (loadedObjectsRef.current.has(info.defaultCar)) {
      setSelectedCar(info.defaultCar);
      selectedCarRef.current = info.defaultCar;
    }
    applyModeVisuals(nextMode);
  };

  const handleClose = () => {
    setIsOpen(false);
    if (onExit) onExit();
  };

  useEffect(() => {
    followCarRef.current = followCam;
  }, [followCam]);

  useEffect(() => {
    if (!isOpen) return;
    const container = mountRef.current;
    if (!container) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const initInfo = GAME_MODES.find((m) => m.id === modeRef.current) ?? GAME_MODES[0];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initInfo.bg);
    const fog = new THREE.FogExp2(initInfo.bg, initInfo.fogDensity);
    scene.fog = fog;
    sceneRef.current = scene;
    fogRef.current = fog;

    const camera = new THREE.PerspectiveCamera(60, container.clientWidth / Math.max(container.clientHeight, 1), 0.2, 3500);
    camera.position.set(0, 8.5, 26);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.49;
    controlsRef.current = controls;

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x2a3647, 1.4));
    const dirLight = new THREE.DirectionalLight(0xfff4e0, 2.5);
    dirLight.position.set(35, 60, 30);
    dirLight.castShadow = true;
    scene.add(dirLight);

    const loader = new GLTFLoader();
    loadedObjectsRef.current.clear();
    let disposed = false;
    let count = 0;

    const normalizeAndPlace = (obj: THREE.Object3D, targetSize: number, pos: [number, number, number], rotY = 0) => {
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
      let files: string[] = Object.values(MODEL_GROUPS).flat();

      try {
        const res = await fetch('/models.json');
        if (res.ok) {
          const data = await res.json();
          if (typeof data.basePath === 'string' && data.basePath.length > 0) {
            basePath = data.basePath.endsWith('/') ? data.basePath : `${data.basePath}/`;
          }
          if (Array.isArray(data.files) && data.files.length > 0) files = data.files;
        }
      } catch {
        // fallback
      }

      const fileSet = new Set(files);
      const carsFound = MODEL_GROUPS.vehicles.filter((v) => fileSet.has(v));
      if (carsFound.length > 0) {
        setAvailableCars(carsFound);
        if (!fileSet.has(selectedCarRef.current)) {
          setSelectedCar(carsFound[0]);
          selectedCarRef.current = carsFound[0];
        }
      }

      const placed = new Set<string>();
      for (const groupKey of Object.keys(MODEL_GROUPS) as GroupKey[]) {
        const list = MODEL_GROUPS[groupKey].filter((name) => fileSet.has(name));
        let i = 0;
        for (const file of list) {
          if (disposed || placed.has(file)) continue;
          placed.add(file);
          const layout = computeLayout(groupKey, file, i);
          try {
            const gltf = await loader.loadAsync(`${basePath}${encodeURIComponent(file)}`);
            if (disposed) return;
            normalizeAndPlace(gltf.scene, layout.size, layout.pos, layout.rotY);
            scene.add(gltf.scene);
            loadedObjectsRef.current.set(file, { obj: gltf.scene, group: groupKey });
            count += 1;
            setLoadedCount(count);
            if (count === 1) setLoading(false);
          } catch {
            // skip missing/corrupt file
          }
          i++;
        }
      }

      applyModeVisuals(modeRef.current);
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
      const info = GAME_MODES.find((m) => m.id === modeRef.current) ?? GAME_MODES[0];
      const activeEntry = loadedObjectsRef.current.get(selectedCarRef.current);
      const car = activeEntry?.obj;
      let moving = false;

      if (car) {
        const step = info.speedStep;
        if (keys['w'] || keys['arrowup']) {
          car.position.z -= step;
          moving = true;
        }
        if (keys['s'] || keys['arrowdown']) {
          car.position.z += step;
          moving = true;
        }
        if (keys['a'] || keys['arrowleft']) {
          car.position.x -= step * 0.85;
          moving = true;
        }
        if (keys['d'] || keys['arrowright']) {
          car.position.x += step * 0.85;
          moving = true;
        }

        if (followCarRef.current) {
          camera.position.lerp(new THREE.Vector3(car.position.x, car.position.y + info.camHeight, car.position.z + info.camDist), 0.12);
          controls.target.lerp(new THREE.Vector3(car.position.x, car.position.y + 1.5, car.position.z - 4), 0.15);
        }
      }

      if (now - lastSpeedUpdate > 140) {
        lastSpeedUpdate = now;
        setSpeedKmh(moving ? info.topSpeedKmh : 0);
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
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [isOpen]);

  if (!isOpen) return null;
  const setHold = (key: string, active: boolean) => {
    keysRef.current[key] = active;
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#0b1017', color: '#fff', display: 'flex', flexDirection: 'column', touchAction: 'none' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'rgba(13, 19, 28, 0.94)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button onClick={handleClose} style={{ background: '#1e293b', color: '#fff', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 8, padding: '6px 10px' }}>← बाहर</button>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>GRB 7 IN 1 WORLD</div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>{currentModeInfo.label} • {selectedCar.replace('.glb', '')} • {loadedCount} models</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ background: '#0f172a', borderRadius: 999, padding: '5px 10px', fontSize: 12 }}>{speedKmh} km/h</span>
          <button onClick={handleClose} style={{ background: '#dc2626', color: '#fff', border: 'none', borderRadius: 8, width: 34, height: 34, fontSize: 18 }}>×</button>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 14px', background: 'rgba(15, 23, 42, 0.85)', fontSize: 12, gap: 8, flexWrap: 'wrap' }}>
        <div><strong>{currentModeInfo.label}</strong> — <span style={{ color: '#cbd5e1' }}>{currentModeInfo.subtitle}</span></div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <select
            value={selectedCar}
            onChange={(e) => {
              setSelectedCar(e.target.value);
              selectedCarRef.current = e.target.value;
              applyModeVisuals(modeRef.current);
            }}
            style={{ background: '#1e293b', color: '#fff', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 6, padding: '4px 8px', fontSize: 12 }}
          >
            {availableCars.map((carName) => (
              <option key={carName} value={carName}>
                {carName.replace('.glb', '')}
              </option>
            ))}
          </select>
          <button onClick={() => setFollowCam((v) => !v)} style={{ background: '#1e293b', color: '#fff', border: '1px solid rgba(255,255,255,0.15)', borderRadius: 6, padding: '4px 9px' }}>
            {followCam ? 'Car Lock: ON' : 'Free Cam'}
          </button>
        </div>
      </div>

      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        <div ref={mountRef} style={{ width: '100%', height: '100%' }} />
        {loading && (
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(11, 16, 23, 0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            लोड हो रहा है... ({loadedCount})
          </div>
        )}
        <div style={{ position: 'absolute', left: 14, bottom: 14, display: 'grid', gridTemplateColumns: 'repeat(3, 46px)', gap: 6 }}>
          <div />
          <button onPointerDown={() => setHold('w', true)} onPointerUp={() => setHold('w', false)} onPointerLeave={() => setHold('w', false)} style={padBtnStyle}>▲</button>
          <div />
          <button onPointerDown={() => setHold('a', true)} onPointerUp={() => setHold('a', false)} onPointerLeave={() => setHold('a', false)} style={padBtnStyle}>◀</button>
          <button onPointerDown={() => setHold('s', true)} onPointerUp={() => setHold('s', false)} onPointerLeave={() => setHold('s', false)} style={padBtnStyle}>▼</button>
          <button onPointerDown={() => setHold('d', true)} onPointerUp={() => setHold('d', false)} onPointerLeave={() => setHold('d', false)} style={padBtnStyle}>▶</button>
        </div>
      </div>

      <div style={{ display: 'flex', overflowX: 'auto', gap: 6, padding: '8px 10px', background: '#0d131c' }}>
        {GAME_MODES.map((m) => (
          <button key={m.id} onClick={() => handleSelectMode(m.id)} style={{ flex: '0 0 auto', padding: '7px 12px', borderRadius: 8, background: m.id === mode ? '#0284c7' : '#1e293b', color: '#fff', fontSize: 12 }}>
            {m.label}
          </button>
        ))}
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
};
