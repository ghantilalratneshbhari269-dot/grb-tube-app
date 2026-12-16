import { Instagram, User, Wand2, Youtube, Zap, type LucideIcon } from 'lucide-react';

export type SectionId = 'tube' | 'shorts' | 'gram' | 'studio' | 'profile';

interface SectionMeta {
  title: string;
  label: string;
  icon: LucideIcon;
  activeClass: string;
}

export const SECTION_IDS: SectionId[] = ['tube', 'gram', 'studio'];

export const SECTIONS: Record<SectionId, SectionMeta> = {
  tube: {
    title: 'GRB TUBE',
    label: 'GRB Tube',
    icon: Youtube,
    activeClass: 'border-red-500 text-red-500',
  },
  shorts: {
    title: 'GRB SHORTS',
    label: 'Shorts',
    icon: Zap,
    activeClass: 'border-red-500 text-red-500',
  },
  gram: {
    title: 'GRB GRAM',
    label: 'GRB Gram',
    icon: Instagram,
    activeClass: 'border-pink-500 text-pink-500',
  },
  studio: {
    title: 'GRB AI STUDIO',
    label: 'AI Studio',
    icon: Wand2,
    activeClass: 'border-amber-400 text-amber-400',
  },
  profile: {
    title: 'GRB PROFILE',
    label: 'प्रोफ़ाइल',
    icon: User,
    activeClass: 'border-amber-400 text-amber-400',
  },
};
