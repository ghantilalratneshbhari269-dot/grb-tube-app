import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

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
  { id: 'open', name: 'Open World', emoji: '🌍', desc: 'खुली दुनिया में घूमो' },
  { id: 'drive', name: 'Driving World', emoji: '🚙', desc: 'अपनी गाड़ी चलाओ' },
  { id: 'adventure', name: 'Adventure World', emoji: '🧭', desc: 'रास्ते खोजो और मिशन पूरे करो' },
  { id: 'hero', name: 'Superhero World', emoji: '🦸', desc: 'हीरो बनकर दुनिया बचाओ' },
  { id: 'island', name: 'Island World', emoji: '🏝️', desc: 'द्वीप और समुद्र की खोज' },
  { id: 'business', name: 'Business World', emoji: '🏙️', desc: 'अपना छोटा बिजनेस बनाओ' },
  { id: 'race', name: 'Racing World', emoji: '🏁', desc: 'रेस ट्रैक पर ड्राइव करो' },
];

interface GameCanvasProps {
  mode: ModeId;
  cameraMode: 'third' | 'first';
  zoom: number;
  moveInput: { x: number; z: number };
}

function GameCanvas({ mode, cameraMode, zoom, moveInput }: GameCanvasProps) {
  const host = useRef<HTMLDivElement | null>(null);
  const moveRef = useRef(moveInput);
  const zoomRef = useRef(zoom);

  useEffect(() => {
    moveRef.current = moveInput;
  }, [moveInput]);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(mode === 'island' ? '#8bc9e8' : '#9bc8e8');
    scene.fog = new THREE.Fog(scene.background, 35, 105);

    const width = el.clientWidth || window.innerWidth;
    const height = el.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 250);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'low-power',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x536078, 2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(18, 30, 12);
    scene.add(sun);

    const mat = (color: string | number) =>
      new THREE.MeshStandardMaterial({ color, roughness: 0.9 });

    const groundColor =
      mode === 'island'
        ? 0xd9c58b
        : mode === 'race'
          ? 0x555b65
          : mode === 'business'
            ? 0x71856d
            : 0x668c55;

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), mat(groundColor));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.06;
    scene.add(ground);

    if (mode === 'island') {
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), mat(0x258dbb));
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = -0.22;
      scene.add(sea);

      const sand = new THREE.Mesh(new THREE.CircleGeometry(34, 64), mat(0xd9c58b));
      sand.rotation.x = -Math.PI / 2;
      sand.position.y = -0.1;
      scene.add(sand);
    }

    // Simple road / race track
    if (mode === 'drive' || mode === 'race') {
      const road = new THREE.Mesh(
        new THREE.PlaneGeometry(mode === 'race' ? 13 : 8, 180),
        mat(0x343941)
      );
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.005, 0);
      scene.add(road);

      for (let z = -80; z < 85; z += 8) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 3.5), mat(0xf4e6a0));
        line.position.set(0, 0.03, z);
        scene.add(line);
      }
    }

    // Buildings and trees
    const buildingColors = ['#b9c4d0', '#9aaabd', '#d0b89b'];
    for (let i = 0; i < 48; i++) {
      const x = ((i * 17) % 70) - 35;
      const z = ((i * 29) % 90) - 45;
      if (Math.abs(x) < 7 && (mode === 'drive' || mode === 'race')) continue;
      if (mode === 'island' && Math.hypot(x, z) < 24) continue;

      if (mode === 'business' || i % 3 === 0) {
        const h = 3 + (i % 6) * 1.6;
        const b = new THREE.Mesh(
          new THREE.BoxGeometry(3, h, 3),
          mat(buildingColors[i % 3])
        );
        b.position.set(x, h / 2, z);
        scene.add(b);
      } else {
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.25, 1.6, 6),
          mat(0x765033)
        );
        trunk.position.set(x, 0.8, z);
        scene.add(trunk);

        const crown = new THREE.Mesh(
          new THREE.ConeGeometry(1.35, 3, 7),
          mat(i % 2 ? 0x276b3a : 0x397c43)
        );
        crown.position.set(x, 2.8, z);
        scene.add(crown);
      }
    }

    // Player
    const player = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.48, 0.9, 4, 8),
      mat(mode === 'hero' ? 0x1b55bd : 0xe7a33b)
    );
    body.position.y = 1.05;
    player.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), mat(0xf0bd91));
    head.position.y = 1.95;
    player.add(head);
    scene.add(player);

    // Vehicle for driving / racing
    const vehicle = new THREE.Group();
    const shell = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.7, 3.6),
      mat(mode === 'race' ? 0xe33a3a : 0x2563c7)
    );
    shell.position.y = 0.8;
    vehicle.add(shell);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.65, 1.65), mat(0x9bd4ed));
    cabin.position.set(0, 1.42, -0.15);
    vehicle.add(cabin);

    for (const wx of [-1, 1]) {
      for (const wz of [-1.15, 1.15]) {
        const w = new THREE.Mesh(
          new THREE.CylinderGeometry(0.38, 0.38, 0.22, 12),
          mat(0x16191f)
        );
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.42, wz);
        vehicle.add(w);
      }
    }

    vehicle.visible = mode === 'drive' || mode === 'race';
    player.visible = !vehicle.visible;
    scene.add(vehicle);

    const actor = vehicle.visible ? vehicle : player;
    actor.position.set(0, 0, 5);

    let yaw = 0;
    let pitch = 0.25;
    const keys: Record<string, boolean> = {};
    let drag = false;
    let lastX = 0;
    let lastY = 0;
    let raf = 0;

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
      pitch = Math.max(-0.15, Math.min(1.05, pitch + (e.clientY - lastY) * 0.004));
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
      const speed = mode === 'drive' || mode === 'race' ? 0.22 : 0.13;
      const m = moveRef.current;

      const dx = m.x + (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
      const dz = m.z + (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0);
      const len = Math.hypot(dx, dz) || 1;

      actor.position.x += (dx / len) * speed;
      actor.position.z += (dz / len) * speed;
      if (dx || dz) actor.rotation.y = Math.atan2(dx, dz);

      const dist = cameraMode === 'first' ? 0.2 : zoomRef.current;
      const target = new THREE.Vector3(
        actor.position.x,
        cameraMode === 'first' ? 1.8 : 1.2,
        actor.position.z
      );
      const desired = new THREE.Vector3(
        target.x + Math.sin(yaw) * Math.cos(pitch) * dist,
        target.y + Math.sin(pitch) * dist + 1,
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
        inset: '54px 0 100px',
        touchAction: 'none',
      }}
    />
  );
}

export default function WorldGame({ onClose }: { onClose?: () => void }) {
  const [mode, setMode] = useState<ModeId>('open');
  const [screen, setScreen] = useState<'home' | 'game'>('home');
  const [cameraMode, setCameraMode] = useState<'third' | 'first'>('third');
  const [zoom, setZoom] = useState(9);
  const [muted, setMuted] = useState(false);
  const [coins, setCoins] = useState(() => Number(localStorage.getItem('grb-coins') || 0));
  const [stick, setStick] = useState({ x: 0, z: 0 });
  const [tip, setTip] = useState('चलने के लिए नीचे कंट्रोल दबाएँ');

  const current = MODES.find((m) => m.id === mode) || MODES[0];

  useEffect(() => {
    localStorage.setItem('grb-coins', String(coins));
  }, [coins]);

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
              ONE APP · SEVEN WORLDS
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
            className="relative min-h-[220px] overflow-hidden rounded-[22px] border border-[#273a58] p-5"
            style={{
              background: 'linear-gradient(135deg, #142d4c, #111a2c 62%, #291b37)',
            }}
          >
            <div className="text-[10px] font-black tracking-[2px] text-[#4dd6e8]">
              WELCOME TO YOUR WORLD
            </div>
            <h1 className="my-3 text-[32px] font-black leading-tight">
              अपनी दुनिया,
              <br />
              <em className="not-italic text-[#f6bd4a]">अपने नियम!</em>
            </h1>
            <p className="text-xs text-[#b8c6d9]">सात अलग-अलग गेम की दुनिया एक ही जगह।</p>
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
                  setMode(m.id);
                  setScreen('game');
                }}
                className="flex min-h-[138px] flex-col gap-1.5 rounded-2xl border border-[#26354b] p-3 text-left text-white"
                style={{ background: 'linear-gradient(145deg, #151f31, #0d1421)' }}
              >
                <span className="text-[27px]">{m.emoji}</span>
                <b className="text-[13px]">{m.name}</b>
                <small className="text-[10px] leading-snug text-[#9aaac0]">{m.desc}</small>
                <i className="mt-auto text-[10px] font-extrabold not-italic text-[#43d5df]">
                  खेलें →
                </i>
              </button>
            ))}
          </div>

          <footer className="py-5 text-center text-[9px] tracking-[1px] text-[#64758f]">
            GRB WORLD · BUILD 1.0 · OFFLINE PLAY
          </footer>
        </main>
      ) : (
        <main className="relative flex min-h-0 flex-1 flex-col">
          {/* Top Game Controls */}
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
            <button
              type="button"
              onClick={() => setMuted((v) => !v)}
              className="rounded-[9px] border border-[#34445b] bg-[#18263a] px-2.5 py-1.5 text-[11px] text-[#eaf3ff]"
            >
              {muted ? '🔇' : '🔊'}
            </button>
          </div>

          {/* 3D Game Canvas */}
          <GameCanvas mode={mode} cameraMode={cameraMode} zoom={zoom} moveInput={stick} />

          {/* HUD */}
          <div className="absolute left-2 right-2 top-[64px] z-10 flex justify-center gap-1.5">
            <button
              type="button"
              onClick={() => setCameraMode((v) => (v === 'third' ? 'first' : 'third'))}
              className="rounded-[9px] border border-[#34445b] bg-[#18263a] px-2 py-1.5 text-[9px] text-[#eaf3ff]"
            >
              📷 {cameraMode === 'third' ? 'Third' : 'First'}
            </button>
            <button
              type="button"
              onClick={() => setZoom((v) => Math.max(3, v - 2))}
              className="rounded-[9px] border border-[#34445b] bg-[#18263a] px-2 py-1.5 text-[9px] text-[#eaf3ff]"
            >
              ＋ Zoom
            </button>
            <button
              type="button"
              onClick={() => setZoom((v) => Math.min(18, v + 2))}
              className="rounded-[9px] border border-[#34445b] bg-[#18263a] px-2 py-1.5 text-[9px] text-[#eaf3ff]"
            >
              － Zoom
            </button>
            <button
              type="button"
              onClick={() => setCoins((c) => c + 1)}
              className="rounded-[9px] border border-[#34445b] bg-[#18263a] px-2 py-1.5 text-[9px] text-[#eaf3ff]"
            >
              🪙 +1
            </button>
          </div>

          {/* Touch Controls */}
          <div className="pointer-events-none absolute bottom-[52px] left-0 right-0 flex h-[105px] items-center justify-between px-5">
            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                onPointerDown={() => setMove(-1, 0)}
                onPointerUp={() => setMove(0, 0)}
                onPointerLeave={() => setMove(0, 0)}
                className="h-10 w-[43px] rounded-xl border border-white/35 bg-[#101a2bc9] text-[17px] text-white"
              >
                ◀
              </button>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onPointerDown={() => setMove(0, -1)}
                  onPointerUp={() => setMove(0, 0)}
                  onPointerLeave={() => setMove(0, 0)}
                  className="h-10 w-[43px] rounded-xl border border-white/35 bg-[#101a2bc9] text-[17px] text-white"
                >
                  ▲
                </button>
                <button
                  type="button"
                  onPointerDown={() => setMove(0, 1)}
                  onPointerUp={() => setMove(0, 0)}
                  onPointerLeave={() => setMove(0, 0)}
                  className="h-10 w-[43px] rounded-xl border border-white/35 bg-[#101a2bc9] text-[17px] text-white"
                >
                  ▼
                </button>
              </div>
              <button
                type="button"
                onPointerDown={() => setMove(1, 0)}
                onPointerUp={() => setMove(0, 0)}
                onPointerLeave={() => setMove(0, 0)}
                className="h-10 w-[43px] rounded-xl border border-white/35 bg-[#101a2bc9] text-[17px] text-white"
              >
                ▶
              </button>
            </div>
            <button
              type="button"
              onClick={() => setTip('एक्शन बटन अभी बेसिक प्रोटोटाइप में है')}
              className="pointer-events-auto h-[58px] w-[68px] rounded-full border border-white/35 bg-[#c24b38c9] text-[10px] font-black text-white"
            >
              ACTION
            </button>
          </div>

          {/* Bottom 7-Mode Switcher Strip */}
          <div className="absolute bottom-0 left-0 right-0 flex h-12 items-center justify-around border-t border-[#28384f] bg-[#09111f]">
            {MODES.map((m) => (
              <button
                type="button"
                key={m.id}
                onClick={() => {
                  setMode(m.id);
                  setTip(m.desc);
                }}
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
