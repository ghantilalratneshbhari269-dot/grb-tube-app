import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  createAsphaltTexture,
  createBuildingTexture,
  createGroundTexture,
} from './textures';
import {
  createDetailedCar,
  createDetailedCharacter,
  createDetailedTree,
  createStreetLight,
} from './models';

type ModeId =
  | 'open'
  | 'drive'
  | 'adventure'
  | 'hero'
  | 'island'
  | 'business'
  | 'race';

interface ModeInfo {
  id: ModeId;
  name: string;
  emoji: string;
  desc: string;
}

const MODES: ModeInfo[] = [
  { id: 'open', name: 'Open World', emoji: '🌍', desc: 'शहर में घूमो या गाड़ी चलाओ' },
  { id: 'drive', name: 'Driving World', emoji: '🚙', desc: 'हाईवे पर असली ड्राइविंग • नाइट्रो बूस्ट' },
  { id: 'adventure', name: 'Adventure World', emoji: '🧭', desc: 'जंगल और रास्ते की खोज • जंप' },
  { id: 'hero', name: 'Superhero World', emoji: '🦸', desc: 'ACTION दबाकर आसमान में उड़ो!' },
  { id: 'island', name: 'Island World', emoji: '🏝️', desc: 'समुद्र किनारा और नारियल के पेड़' },
  { id: 'business', name: 'Business World', emoji: '🏙️', desc: 'ACTION से प्रॉपर्टी खरीदकर कमाओ' },
  { id: 'race', name: 'Racing World', emoji: '🏁', desc: 'रेस ट्रैक पर तेज़ रफ़्तार और नाइट्रो' },
];

interface GameCanvasProps {
  mode: ModeId;
  cameraMode: 'third' | 'first';
  zoom: number;
  inCar: boolean;
  moveInput: { x: number; z: number };
  actionTrigger: number;
  onSpeedChange: (kmh: number) => void;
}

function GameCanvas({
  mode,
  cameraMode,
  zoom,
  inCar,
  moveInput,
  actionTrigger,
  onSpeedChange,
}: GameCanvasProps) {
  const host = useRef<HTMLDivElement | null>(null);
  const moveRef = useRef(moveInput);
  const zoomRef = useRef(zoom);
  const inCarRef = useRef(inCar);
  const actionRef = useRef(actionTrigger);
  const lastActionRef = useRef(actionTrigger);

  useEffect(() => {
    moveRef.current = moveInput;
  }, [moveInput]);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    inCarRef.current = inCar;
  }, [inCar]);

  useEffect(() => {
    actionRef.current = actionTrigger;
  }, [actionTrigger]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;

    const scene = new THREE.Scene();
    const isIsland = mode === 'island';
    const isRace = mode === 'race';
    const isDrive = mode === 'drive';
    const isBusiness = mode === 'business';
    const isHero = mode === 'hero';

    // आसमान और कोहरा (Fog)
    const skyColor = isIsland ? '#7cc7f0' : isRace ? '#6495c4' : '#8ab8df';
    scene.background = new THREE.Color(skyColor);
    scene.fog = new THREE.Fog(skyColor, 45, 135);

    const width = el.clientWidth || window.innerWidth;
    const height = el.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 280);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'default',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    // बेहतर रोशनी (Hemisphere + सूरज की रोशनी)
    scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x3b4a5e, 1.45));
    const sun = new THREE.DirectionalLight(0xfff5e0, 2.2);
    sun.position.set(28, 42, 22);
    scene.add(sun);

    // ज़मीन (असली टेक्सचर के साथ)
    const groundTex = createGroundTexture(
      isIsland ? 'sand' : isBusiness ? 'city' : 'grass'
    );
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 260),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.92 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.06;
    scene.add(ground);

    // Island मोड में समुद्र
    if (isIsland) {
      const sea = new THREE.Mesh(
        new THREE.PlaneGeometry(280, 280),
        new THREE.MeshStandardMaterial({
          color: 0x0e7490,
          metalness: 0.45,
          roughness: 0.2,
        })
      );
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = -0.25;
      scene.add(sea);

      const sand = new THREE.Mesh(
        new THREE.CircleGeometry(36, 48),
        new THREE.MeshStandardMaterial({ map: createGroundTexture('sand'), roughness: 0.9 })
      );
      sand.rotation.x = -Math.PI / 2;
      sand.position.y = -0.08;
      scene.add(sand);
    }

    // डामर (Asphalt) सड़क और स्ट्रीट लाइट्स
    if (isDrive || isRace || mode === 'open' || isBusiness) {
      const roadTex = createAsphaltTexture(isRace ? 3 : 2);
      roadTex.repeat.set(1, 20);
      const road = new THREE.Mesh(
        new THREE.PlaneGeometry(isRace ? 15 : 10, 220),
        new THREE.MeshStandardMaterial({
          map: roadTex,
          roughness: 0.65,
          metalness: 0.1,
        })
      );
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.01, 0);
      scene.add(road);

      // सड़क के दोनों किनारों पर स्ट्रीट लाइट्स
      for (let z = -90; z <= 90; z += 22) {
        const leftLight = createStreetLight();
        leftLight.position.set(isRace ? -8.2 : -5.8, 0, z);
        scene.add(leftLight);

        const rightLight = createStreetLight();
        rightLight.position.set(isRace ? 8.2 : 5.8, 0, z);
        rightLight.rotation.y = Math.PI;
        scene.add(rightLight);
      }
    }

    // बिल्डिंग्स (खिड़कियों वाले PBR टेक्सचर के साथ) और असली पेड़
    const bTexList = [
      createBuildingTexture(0),
      createBuildingTexture(1),
      createBuildingTexture(2),
      createBuildingTexture(3),
    ];

    for (let i = 0; i < 42; i++) {
      const x = ((i * 19) % 86) - 43;
      const z = ((i * 31) % 120) - 60;
      if (Math.abs(x) < 10 && (isDrive || isRace || mode === 'open' || isBusiness)) continue;
      if (isIsland && Math.hypot(x, z) < 22) continue;

      if (isBusiness || (mode !== 'adventure' && !isIsland && i % 2 === 0)) {
        const h = 8 + (i % 6) * 3.8;
        const w = 5.2 + (i % 2) * 1.4;
        const bMat = new THREE.MeshStandardMaterial({
          map: bTexList[i % bTexList.length],
          roughness: 0.45,
          metalness: 0.25,
        });
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), bMat);
        b.position.set(x, h / 2, z);
        scene.add(b);
      } else {
        const tree = createDetailedTree(isIsland);
        tree.position.set(x, 0, z);
        scene.add(tree);
      }
    }

    // डिटेल्ड 3D कैरेक्टर और 3D कार
    const charRig = createDetailedCharacter(isHero);
    const carRig = createDetailedCar(
      isRace ? 0xe11d48 : isDrive ? 0x2563eb : 0x0ea5e9,
      isRace
    );

    charRig.group.position.set(0, 0, 5);
    carRig.group.position.set(0, 0, 5);
    scene.add(charRig.group);
    scene.add(carRig.group);

    let yaw = 0;
    let pitch = 0.26;
    let drag = false;
    let lastX = 0;
    let lastY = 0;
    let raf = 0;
    let walkPhase = 0;
    let velocityY = 0;
    let posY = 0;
    let boostTimer = 0;
    let flyActive = false;
    const keys: Record<string, boolean> = {};

    const resize = () => {
      if (!el) return;
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', resize);

    const down = (e: PointerEvent) => {
      drag = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const up = () => {
      drag = false;
    };
    const motion = (e: PointerEvent) => {
      if (!drag) return;
      yaw -= (e.clientX - lastX) * 0.006;
      pitch = Math.max(-0.1, Math.min(1.0, pitch + (e.clientY - lastY) * 0.004));
      lastX = e.clientX;
      lastY = e.clientY;
    };

    renderer.domElement.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointermove', motion);

    const keydown = (e: KeyboardEvent) => {
      keys[e.key] = true;
    };
    const keyup = (e: KeyboardEvent) => {
      keys[e.key] = false;
    };
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);

    const animate = () => {
      raf = requestAnimationFrame(animate);

      const useCar = inCarRef.current;
      carRig.group.visible = useCar;
      charRig.group.visible = !useCar;
      const actor = useCar ? carRig.group : charRig.group;

      // ACTION बटन का असली काम
      if (actionRef.current !== lastActionRef.current) {
        lastActionRef.current = actionRef.current;
        if (useCar) {
          boostTimer = 70; // नाइट्रो बूस्ट
        } else if (isHero) {
          flyActive = !flyActive;
        } else if (posY <= 0.05) {
          velocityY = 0.28; // जंप
        }
      }

      if (boostTimer > 0) boostTimer -= 1;

      const m = moveRef.current;
      const dx = m.x + (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
      const dz = m.z + (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0);
      const moving = dx !== 0 || dz !== 0;

      const baseSpeed = useCar ? (isRace ? 0.42 : 0.3) : 0.16;
      const speed = baseSpeed * (boostTimer > 0 ? 1.85 : 1);

      if (moving) {
        const len = Math.hypot(dx, dz) || 1;
        const vx = (dx / len) * speed;
        const vz = (dz / len) * speed;
        actor.position.x = Math.max(-95, Math.min(95, actor.position.x + vx));
        actor.position.z = Math.max(-95, Math.min(95, actor.position.z + vz));
        actor.rotation.y = Math.atan2(dx, dz);

        // गाड़ी और कैरेक्टर को एक ही जगह सिंक रखना
        carRig.group.position.copy(actor.position);
        charRig.group.position.copy(actor.position);

        if (useCar) {
          // असली घूमते पहिये
          for (const w of carRig.wheels) {
            w.rotation.x += speed * 2.1;
          }
          onSpeedChange(Math.round(speed * 260));
        } else {
          // चलते समय हाथ-पैर हिलाना
          walkPhase += 0.22;
          charRig.leftLeg.rotation.x = Math.sin(walkPhase) * 0.65;
          charRig.rightLeg.rotation.x = -Math.sin(walkPhase) * 0.65;
          charRig.leftArm.rotation.x = -Math.sin(walkPhase) * 0.55;
          charRig.rightArm.rotation.x = Math.sin(walkPhase) * 0.55;
          onSpeedChange(Math.round(speed * 70));
        }
      } else {
        charRig.leftLeg.rotation.x = 0;
        charRig.rightLeg.rotation.x = 0;
        charRig.leftArm.rotation.x = 0;
        charRig.rightArm.rotation.x = 0;
        onSpeedChange(0);
      }

      // जंप और सुपरहीरो फ़्लाइट फिजिक्स
      if (!useCar) {
        if (flyActive && isHero) {
          posY += (10 - posY) * 0.08;
        } else {
          posY += velocityY;
          if (posY > 0) velocityY -= 0.016;
          if (posY <= 0) {
            posY = 0;
            velocityY = 0;
          }
        }
        actor.position.y = posY;
      } else {
        actor.position.y = 0;
      }

      // कैमरा ट्रैकिंग
      const dist = cameraMode === 'first' ? 0.35 : zoomRef.current;
      const target = new THREE.Vector3(
        actor.position.x,
        actor.position.y + (cameraMode === 'first' ? 1.85 : 1.4),
        actor.position.z
      );
      const desired = new THREE.Vector3(
        target.x + Math.sin(yaw) * Math.cos(pitch) * dist,
        target.y + Math.sin(pitch) * dist + 1.2,
        target.z + Math.cos(yaw) * Math.cos(pitch) * dist
      );
      camera.position.lerp(desired, 0.12);
      camera.lookAt(target);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointermove', motion);
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      renderer.domElement.removeEventListener('pointerdown', down);
      renderer.dispose();
      el.innerHTML = '';
    };
  }, [mode, cameraMode]);

  return (
    <div
      ref={host}
      style={{
        position: 'absolute',
        inset: '54px 0 50px',
        touchAction: 'none',
      }}
    />
  );
}

export default function WorldGame({ onClose }: { onClose?: () => void }) {
  const [mode, setMode] = useState<ModeId>('open');
  const [screen, setScreen] = useState<'home' | 'game'>('home');
  const [cameraMode, setCameraMode] = useState<'third' | 'first'>('third');
  const [zoom, setZoom] = useState(11);
  const [inCar, setInCar] = useState(false);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [coins, setCoins] = useState(() => Number(localStorage.getItem('grb-coins') || 100));
  const [shops, setShops] = useState(() => Number(localStorage.getItem('grb-shops') || 0));
  const [stick, setStick] = useState({ x: 0, z: 0 });
  const [actionTrigger, setActionTrigger] = useState(0);
  const [tip, setTip] = useState('चलने के लिए नीचे कंट्रोल दबाएँ');

  const current = MODES.find((m) => m.id === mode) || MODES[0];

  useEffect(() => {
    localStorage.setItem('grb-coins', String(coins));
  }, [coins]);

  useEffect(() => {
    localStorage.setItem('grb-shops', String(shops));
  }, [shops]);

  // बिज़नेस वर्ल्ड में ख़रीदी गई दुकानों से हर 3 सेकंड में असली कमाई
  useEffect(() => {
    if (shops <= 0) return;
    const t = window.setInterval(() => {
      setCoins((c) => c + shops * 5);
    }, 3000);
    return () => window.clearInterval(t);
  }, [shops]);

  const switchMode = (newMode: ModeId) => {
    setMode(newMode);
    setInCar(newMode === 'drive' || newMode === 'race');
    const info = MODES.find((m) => m.id === newMode);
    if (info) setTip(info.desc);
  };

  const handleAction = () => {
    setActionTrigger((n) => n + 1);
    if (mode === 'business') {
      if (coins >= 50) {
        setCoins((c) => c - 50);
        setShops((s) => s + 1);
        setTip('नई दुकान खरीद ली! अब हर 3 सेकंड में कमाई बढ़ेगी');
      } else {
        setTip('दुकान खरीदने के लिए 50 कॉइन चाहिए');
      }
    } else if (inCar) {
      setTip('🔥 नाइट्रो बूस्ट चालू!');
    } else if (mode === 'hero') {
      setTip('🦸 सुपरहीरो उड़ान मोड बदला!');
    } else {
      setTip('⬆️ जंप!');
    }
  };

  const setMove = (x: number, z: number) => setStick({ x, z });

  return (
    <div
      className="fixed inset-0 z-[9999] mx-auto flex h-dvh max-w-[520px] flex-col overflow-hidden text-[#f7f8fc]"
      style={{
        background: 'radial-gradient(circle at 70% 0, #182944 0, #070b14 48%)',
        fontFamily: 'Inter, system-ui, -apple-system, "Noto Sans Devanagari", sans-serif',
      }}
    >
      {/* Header */}
      <header
        className="flex h-16 shrink-0 items-center justify-between border-b border-[#263247] px-4"
        style={{ background: '#0a1020ef' }}
      >
        <div className="flex items-center gap-2.5">
          <span
            className="rounded-[10px] px-2.5 py-1.5 text-lg font-black italic text-[#07111c]"
            style={{ background: 'linear-gradient(135deg, #f6b932, #20d4e8)' }}
          >
            GRB
          </span>
          <div>
            <b className="block text-[13px] tracking-[0.7px]">GRB 7 IN 1 WORLD</b>
            <small className="block text-[8px] tracking-[1.6px] text-[#8ea1bc]">
              3D ENGINE · SEVEN WORLDS
            </small>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCoins((c) => c + 10)}
            className="rounded-[20px] border border-[#5c4b23] bg-[#241d0e] px-3 py-1.5 text-xs font-extrabold text-[#ffdc7b]"
          >
            🪙 {coins}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white"
              aria-label="Close Game"
            >
              ✕
            </button>
          )}
        </div>
      </header>

      {screen === 'home' ? (
        <main className="flex-1 overflow-auto p-4 pb-8">
          <section
            className="relative min-h-[210px] overflow-hidden rounded-[22px] border border-[#273a58] p-5"
            style={{
              background: 'linear-gradient(135deg, #142d4c, #111a2c 62%, #291b37)',
            }}
          >
            <div className="text-[10px] font-black tracking-[2px] text-[#4dd6e8]">
              UPGRADED 3D WORLD
            </div>
            <h1 className="my-3 text-[32px] font-black leading-tight">
              अपनी दुनिया,
              <br />
              <em className="not-italic text-[#f6bd4a]">अपने नियम!</em>
            </h1>
            <p className="text-xs text-[#b8c6d9]">
              असली डामर सड़क, चमकती गाड़ियाँ, खिड़कियों वाली इमारतें और 7 वर्ल्ड।
            </p>
            <button
              type="button"
              onClick={() => setScreen('game')}
              className="mt-3 rounded-xl px-4 py-3 text-xs font-black text-[#07111c]"
              style={{ background: 'linear-gradient(90deg, #e9a82e, #15c5d6)' }}
            >
              ▶ गेम शुरू करें
            </button>
          </section>

          <h2 className="mb-3 mt-5 text-[17px] font-bold">अपनी दुनिया चुनें</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {MODES.map((m) => (
              <button
                type="button"
                key={m.id}
                onClick={() => {
                  switchMode(m.id);
                  setScreen('game');
                }}
                className="flex min-h-[130px] flex-col gap-1.5 rounded-2xl border border-[#26354b] p-3 text-left text-white"
                style={{ background: 'linear-gradient(145deg, #151f31, #0d1421)' }}
              >
                <span className="text-[26px]">{m.emoji}</span>
                <b className="text-[13px]">{m.name}</b>
                <small className="text-[10px] leading-snug text-[#9aaac0]">{m.desc}</small>
                <i className="mt-auto text-[10px] font-extrabold not-italic text-[#43d5df]">
                  खेलें →
                </i>
              </button>
            ))}
          </div>
        </main>
      ) : (
        <main className="relative flex min-h-0 flex-1 flex-col">
          {/* Top Bar */}
          <div className="z-20 flex h-[54px] shrink-0 items-center justify-between border-b border-[#263247] bg-[#0c1422] px-2.5">
            <button
              type="button"
              onClick={() => setScreen('home')}
              className="rounded-[9px] border border-[#34445b] bg-[#18263a] px-2.5 py-1.5 text-[11px] text-[#eaf3ff]"
            >
              ‹ मेन्यू
            </button>
            <div className="text-center">
              <b className="block text-xs">
                {current.emoji} {current.name}
              </b>
              <small className="block text-[9px] text-[#91a5bd]">{tip}</small>
            </div>
            <div className="rounded-[9px] border border-[#34445b] bg-[#18263a] px-2 py-1 text-[10px] font-bold text-[#4de0e7]">
              {speedKmh} km/h
            </div>
          </div>

          {/* 3D Canvas */}
          <GameCanvas
            mode={mode}
            cameraMode={cameraMode}
            zoom={zoom}
            inCar={inCar}
            moveInput={stick}
            actionTrigger={actionTrigger}
            onSpeedChange={setSpeedKmh}
          />

          {/* HUD */}
          <div className="absolute left-2 right-2 top-[62px] z-10 flex flex-wrap justify-center gap-1.5">
            <button
              type="button"
              onClick={() => setCameraMode((v) => (v === 'third' ? 'first' : 'third'))}
              className="rounded-[9px] border border-[#34445b] bg-[#18263a]/90 px-2 py-1.5 text-[9px] text-[#eaf3ff]"
            >
              📷 {cameraMode === 'third' ? 'Third' : 'First'}
            </button>
            <button
              type="button"
              onClick={() => setZoom((v) => Math.max(4, v - 2))}
              className="rounded-[9px] border border-[#34445b] bg-[#18263a]/90 px-2 py-1.5 text-[9px] text-[#eaf3ff]"
            >
              ＋ Zoom
            </button>
            <button
              type="button"
              onClick={() => setZoom((v) => Math.min(20, v + 2))}
              className="rounded-[9px] border border-[#34445b] bg-[#18263a]/90 px-2 py-1.5 text-[9px] text-[#eaf3ff]"
            >
              － Zoom
            </button>
            <button
              type="button"
              onClick={() => setInCar((c) => !c)}
              className="rounded-[9px] border border-[#34445b] bg-[#18263a]/90 px-2 py-1.5 text-[9px] font-bold text-amber-300"
            >
              {inCar ? '🚶 उतरो' : '🚙 गाड़ी'}
            </button>
            {mode === 'business' && (
              <span className="rounded-[9px] border border-emerald-500/40 bg-emerald-950/80 px-2 py-1.5 text-[9px] text-emerald-300">
                🏪 दुकान: {shops}
              </span>
            )}
          </div>

          {/* Touch Controls */}
          <div className="pointer-events-none absolute bottom-[56px] left-0 right-0 flex h-[108px] items-center justify-between px-5">
            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                onPointerDown={() => setMove(-1, 0)}
                onPointerUp={() => setMove(0, 0)}
                onPointerLeave={() => setMove(0, 0)}
                className="h-11 w-[46px] rounded-xl border border-white/35 bg-[#101a2bd9] text-[18px] text-white"
              >
                ◀
              </button>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onPointerDown={() => setMove(0, -1)}
                  onPointerUp={() => setMove(0, 0)}
                  onPointerLeave={() => setMove(0, 0)}
                  className="h-11 w-[46px] rounded-xl border border-white/35 bg-[#101a2bd9] text-[18px] text-white"
                >
                  ▲
                </button>
                <button
                  type="button"
                  onPointerDown={() => setMove(0, 1)}
                  onPointerUp={() => setMove(0, 0)}
                  onPointerLeave={() => setMove(0, 0)}
                  className="h-11 w-[46px] rounded-xl border border-white/35 bg-[#101a2bd9] text-[18px] text-white"
                >
                  ▼
                </button>
              </div>
              <button
                type="button"
                onPointerDown={() => setMove(1, 0)}
                onPointerUp={() => setMove(0, 0)}
                onPointerLeave={() => setMove(0, 0)}
                className="h-11 w-[46px] rounded-xl border border-white/35 bg-[#101a2bd9] text-[18px] text-white"
              >
                ▶
              </button>
            </div>
            <button
              type="button"
              onClick={handleAction}
              className="pointer-events-auto h-[62px] w-[72px] rounded-full border border-white/40 bg-[#c24b38e6] text-[10px] font-black text-white shadow-lg active:scale-95"
            >
              {mode === 'business'
                ? 'खरीदो (50)'
                : inCar
                  ? 'NITRO'
                  : mode === 'hero'
                    ? 'FLY'
                    : 'JUMP'}
            </button>
          </div>

          {/* Bottom 7-Mode Switcher Strip */}
          <div className="absolute bottom-0 left-0 right-0 flex h-[50px] items-center justify-around border-t border-[#28384f] bg-[#09111f]">
            {MODES.map((m) => (
              <button
                type="button"
                key={m.id}
                onClick={() => switchMode(m.id)}
                className={`flex flex-col items-center gap-0.5 border-0 bg-transparent p-1 text-[15px] ${
                  mode === m.id ? 'text-[#4de0e7]' : 'text-[#a9b7ca]'
                }`}
              >
                <span>{m.emoji}</span>
                <small className="text-[8px]">{m.name.split(' ')[0]}</small>
              </button>
            ))}
          </div>
        </main>
      )}
    </div>
  );
}
