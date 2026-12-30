import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';
import { OrbitControls } from 'https://unpkg.com/three@0.169.0/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'https://unpkg.com/three@0.169.0/examples/jsm/loaders/GLTFLoader.js';

export async function startGRBViewer(containerId = 'grb-3d-root') {
  const container = document.getElementById(containerId);
  if (!container) return;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x141b24);

  const camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 2000);
  camera.position.set(12, 10, 18);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.4));
  const dirLight = new THREE.DirectionalLight(0xffffff, 2.0);
  dirLight.position.set(25, 40, 20);
  scene.add(dirLight);

  const loader = new GLTFLoader();
  // रूट में viewer.js हो, तब भी public/models.json से लिस्ट पढ़ें
  const manifestRes = await fetch('/models.json');
  const { basePath = '/', files = [] } = await manifestRes.json();

  let playerCar = null;

  async function placeModel(fileName, targetSize, pos, rotY = 0) {
    const url = `${basePath}${encodeURIComponent(fileName)}`;
    const gltf = await loader.loadAsync(url);
    const root = gltf.scene;

    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    root.scale.setScalar(targetSize / maxDim);

    box.setFromObject(root);
    root.position.set(pos[0], -box.min.y + pos[1], pos[2]);
    root.rotation.y = rotY;
    scene.add(root);
    return root;
  }

  if (files.includes('Road Bits.glb')) await placeModel('Road Bits.glb', 30, [0, 0, 0]);
  if (files.includes('Police Car.glb')) playerCar = await placeModel('Police Car.glb', 3.2, [0, 0, 4]);
  if (files.includes('Traffic Light.glb')) await placeModel('Traffic Light.glb', 5, [4.5, 0, 6]);
  if (files.includes('Tree.glb')) await placeModel('Tree.glb', 9, [14, 0, -10]);

  const keys = {};
  addEventListener('keydown', (e) => (keys[e.key.toLowerCase()] = true));
  addEventListener('keyup', (e) => (keys[e.key.toLowerCase()] = false));

  function animate() {
    requestAnimationFrame(animate);
    if (playerCar) {
      if (keys['w'] || keys['arrowup']) playerCar.translateZ(-0.15);
      if (keys['s'] || keys['arrowdown']) playerCar.translateZ(0.15);
      if (keys['a'] || keys['arrowleft']) playerCar.rotation.y += 0.03;
      if (keys['d'] || keys['arrowright']) playerCar.rotation.y -= 0.03;
    }
    controls.update();
    renderer.render(scene, camera);
  }
  animate();
}
