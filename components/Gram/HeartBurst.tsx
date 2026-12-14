import type { CSSProperties } from 'react';
import { Heart } from 'lucide-react';
import './heartBurst.css';

const PARTICLES = [
  { dx: '-56px', dy: '-48px' },
  { dx: '0px', dy: '-72px' },
  { dx: '56px', dy: '-48px' },
  { dx: '-64px', dy: '12px' },
  { dx: '64px', dy: '12px' },
];

export default function HeartBurst() {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <Heart className="animate-heart-pop h-24 w-24 fill-white text-white drop-shadow-[0_0_18px_rgba(255,255,255,0.4)]" />
      {PARTICLES.map((particle, index) => (
        <Heart
          key={index}
          style={{ '--dx': particle.dx, '--dy': particle.dy } as CSSProperties}
          className="animate-heart-particle absolute h-6 w-6 fill-pink-500 text-pink-500"
        />
      ))}
    </div>
  );
}
