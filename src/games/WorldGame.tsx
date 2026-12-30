import React, { useEffect, useRef } from 'react';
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

const GROUP_CONFIG: Record<
  GroupKey,
  { size: number; spacing: number; startX: number; startZ: number; yOffset?: number }
> = {
  roadAndTraffic: { size: 45, spacing: 10, startX: 0, startZ: 0 },
  vehicles: { size: 3.6, spacing: 7, startX: -24, startZ: 12 },
  buildings: { size: 18, spacing: 22, startX: -35, startZ: -28 },
  characters: { size: 2.0, spacing: 3.5, startX: -6, startZ: 9 },
  natureAndProps: { size: 4.5, spacing: 6, startX: 14, startZ: -18 },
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
        await placeFn(file, 3.4, [0, 0, 4], 0);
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

export default function WorldGame() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1b2430);
    scene.fog = new THREE.FogExp2(0x1b2430, 0.012);

    const camera = new THREE.PerspectiveCamera(
      60,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      2500
    );
    camera.position.set(12, 9, 16);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x88a4c4);
    const envLight = new THREE.DirectionalLight(0xffffff, 3);
    envLight.position.set(10, 20, 10);
    envScene.add(envLight);
    scene.environment = pmrem.fromScene(envScene).texture;
    pmrem.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.49;

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x27303f, 1.2);
    scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xfff1dc, 2.4);
    dirLight.position.set(25, 42, 20);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    scene.add(dirLight);

    const loader = new GLTFLoader();
    let playerCar: THREE.Object3D | null = null;
    let disposed = false;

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
        // models.json न मिले तो डिफ़ॉल्ट ग्रुप लिस्ट से कोशिश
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
        if (file === 'Police Car.glb') playerCar = gltf.scene;
      };

      const fallbackFiles = Object.values(MODEL_GROUPS).flat();
      await loadGroupedModels(allowedFiles ?? fallbackFiles, placeFile);
    })();

    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => (keys[e.key.toLowerCase()] = true);
    const onKeyUp = (e: KeyboardEvent) => (keys[e.key.toLowerCase()] = false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (playerCar) {
        if (keys['w'] || keys['arrowup']) playerCar.translateZ(-0.16);
        if (keys['s'] || keys['arrowdown']) playerCar.translateZ(0.16);
        if (keys['a'] || keys['arrowleft']) playerCar.rotation.y += 0.035;
        if (keys['d'] || keys['arrowright']) playerCar.rotation.y -= 0.035;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(container.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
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
  }, []);

  return <div ref={mountRef} style={{ width: '100%', height: '100%', minHeight: '70vh' }} />;
}
