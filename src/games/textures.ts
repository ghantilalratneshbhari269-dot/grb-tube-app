import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

/** डामर (Asphalt) सड़क का असली खुरदुरा टेक्सचर + सफेद किनारे और पीली लाइन */
export function createAsphaltTexture(lanes = 2): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);

  // गहरा डामर बेस
  ctx.fillStyle = '#25282e';
  ctx.fillRect(0, 0, 512, 512);

  // छोटे-छोटे डामर के दाने (रियलिस्टिक लुक)
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 28 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // सड़क के दोनों किनारे सफेद पट्टी
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(14, 0, 10, 512);
  ctx.fillRect(488, 0, 10, 512);

  // बीच की टूटी हुई पीली/सफेद लेन लाइन
  ctx.fillStyle = lanes >= 3 ? '#f8fafc' : '#facc15';
  const step = 512 / lanes;
  for (let l = 1; l < lanes; l++) {
    const lx = l * step - 5;
    for (let y = 0; y < 512; y += 64) {
      ctx.fillRect(lx, y + 8, 10, 36);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** ऊँची इमारतों की चमकती खिड़कियों वाला टेक्सचर */
export function createBuildingTexture(variant: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  const palettes = [
    { wall: '#334155', win: '#7dd3fc', dark: '#0f172a' },
    { wall: '#475569', win: '#fef08a', dark: '#1e293b' },
    { wall: '#52525b', win: '#a5f3fc', dark: '#18181b' },
    { wall: '#64748b', win: '#fde68a', dark: '#0f172a' },
  ];
  const p = palettes[variant % palettes.length];

  ctx.fillStyle = p.wall;
  ctx.fillRect(0, 0, 256, 512);

  // हर फ़्लोर की लाइन और खिड़कियाँ
  const cols = 4;
  const rows = 10;
  const cw = 256 / cols;
  const rh = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = Math.random() > 0.35;
      ctx.fillStyle = lit ? p.win : p.dark;
      ctx.fillRect(c * cw + 8, r * rh + 8, cw - 16, rh - 16);

      // खिड़की पर हल्का शीशे का रिफ्लेक्शन
      if (lit) {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(c * cw + 10, r * rh + 10, (cw - 20) * 0.45, rh - 20);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** हरी घास और मिट्टी का नेचुरल टेक्सचर */
export function createGroundTexture(kind: 'grass' | 'sand' | 'city'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);

  if (kind === 'sand') {
    ctx.fillStyle = '#d6b97b';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3000; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.fillStyle = Math.random() > 0.5 ? '#c7a768' : '#e4cc97';
      ctx.fillRect(x, y, 2, 2);
    }
  } else if (kind === 'city') {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#3d6e35';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3500; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.fillStyle = Math.random() > 0.5 ? '#2f5a28' : '#4f8543';
      ctx.fillRect(x, y, 2, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
