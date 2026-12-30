import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const CORE_MODELS: Array<{
  file: string;
  size: number;
  pos: [number, number, number];
  rotY?: number;
  isPlayer?: boolean;
}> = [
  { file: 'Road Bits.glb', size: 45, pos: [0, 0, 0] },
  { file: 'Police Car.glb', size: 3.4, pos: [0, 0, 4], isPlayer: true },
  { file: 'SUV.glb', size: 3.6, pos: [-6, 0, -3], rotY: 0.35 },
  { file: 'Van.glb', size: 4.0, pos: [7, 0, -5], rotY: -1.4 },
  { file: 'Traffic Light.glb', size: 5.2, pos: [4.5, 0, 6] },
  { file: 'Tree.glb', size: 10, pos: [14, 0, -10] },
];

export default function WorldGame() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1b2430);
    scene.fog = new THREE.FogExp2(0x1b2430, 0.014);

    const camera = new THREE.PerspectiveCamera(
      60,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      2000
    );
    camera.position.set(12, 9, 16);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // हल्का procedural environment ताकि गाड़ियों के काँच और धातु में चमक आए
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
      let allowedFiles: string[] | null = null;
      try {
        const res = await fetch('/models.json');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.files)) allowedFiles = data.files;
        }
      } catch {
        // models.json न मिले तो सीधे नाम से कोशिश
      }

      for (const item of CORE_MODELS) {
        if (disposed) return;
        if (allowedFiles && !allowedFiles.includes(item.file)) continue;
        try {
          const gltf = await loader.loadAsync(`/${encodeURIComponent(item.file)}`);
          if (disposed) return;
          normalizeAndPlace(gltf.scene, item.size, item.pos, item.rotY ?? 0);
          scene.add(gltf.scene);
          if (item.isPlayer) playerCar = gltf.scene;
        } catch {
          // जो फ़ाइल मिस हो उसे स्किप करें ताकि सीन न रुके
        }
      }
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
