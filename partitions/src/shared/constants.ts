import type { BlockColor, SectionKind, Subdivision, SymbolCode } from './types';

export interface InstrumentDef {
  id: string;
  label: string;
  shortLabel: string;
  family: 'claire' | 'grave' | 'aigu' | 'effet';
  accentColor: string;
  defaultSymbols: SymbolCode[];
}

export const INSTRUMENTS: InstrumentDef[] = [
  {
    id: 'caixa',
    label: 'Caixa (Caisse claire)',
    shortLabel: 'Caixa',
    family: 'claire',
    accentColor: '#dc2626',
    defaultSymbols: ['R', 'L', 'Z', 'ghost', 'rimshot', 'cross'],
  },
  {
    id: 'repinique',
    label: 'Repinique',
    shortLabel: 'Repinique',
    family: 'claire',
    accentColor: '#ea580c',
    defaultSymbols: ['R', 'L', 'Z', 'ghost', 'rimshot', 'cross'],
  },
  {
    id: 'surdo1',
    label: 'Surdo 1 (Grave)',
    shortLabel: 'Surdo 1',
    family: 'grave',
    accentColor: '#0f766e',
    defaultSymbols: ['S1', 'stopped', 'R', 'L'],
  },
  {
    id: 'surdo2',
    label: 'Surdo 2 (Médium)',
    shortLabel: 'Surdo 2',
    family: 'grave',
    accentColor: '#0369a1',
    defaultSymbols: ['S2', 'stopped', 'R', 'L'],
  },
  {
    id: 'surdo3',
    label: 'Surdo 3 (Coupe / Terceira)',
    shortLabel: 'Surdo 3',
    family: 'grave',
    accentColor: '#4338ca',
    defaultSymbols: ['S3', 'stopped', 'R', 'L'],
  },
  {
    id: 'tamborim',
    label: 'Tamborim',
    shortLabel: 'Tamborim',
    family: 'aigu',
    accentColor: '#be123c',
    defaultSymbols: ['R', 'L', 'ghost', 'stopped'],
  },
  {
    id: 'agogo',
    label: 'Agogô',
    shortLabel: 'Agogô',
    family: 'aigu',
    accentColor: '#b45309',
    defaultSymbols: ['R', 'L', 'cross', 'stopped'],
  },
  {
    id: 'chocalho',
    label: 'Chocalho (Ganza)',
    shortLabel: 'Chocalho',
    family: 'effet',
    accentColor: '#6d28d9',
    defaultSymbols: ['R', 'L', 'ghost', 'Z'],
  },
  {
    id: 'cuica',
    label: 'Cuica',
    shortLabel: 'Cuica',
    family: 'effet',
    accentColor: '#047857',
    defaultSymbols: ['R', 'L', 'stopped', 'ghost'],
  },
];

export function getInstrumentDef(id: string): InstrumentDef {
  const found = INSTRUMENTS.find((i) => i.id === id);
  if (found) return found;
  return {
    id,
    label: id.charAt(0).toUpperCase() + id.slice(1),
    shortLabel: id.charAt(0).toUpperCase() + id.slice(1),
    family: 'claire',
    accentColor: '#3f3f46',
    defaultSymbols: ['R', 'L', 'Z', 'ghost', 'rimshot', 'cross', 'stopped'],
  };
}

export interface SymbolPaletteItem {
  code: string;
  name: string;
  description: string;
  category: 'symbol' | 'modifier' | 'cue' | 'block';
  color: string;
}

export const SYMBOL_PALETTE: SymbolPaletteItem[] = [
  {
    code: 'R',
    name: 'Strong (R)',
    description: 'Main droite — cercle rouge',
    category: 'symbol',
    color: '#dc2626',
  },
  {
    code: 'L',
    name: 'Weak (L)',
    description: 'Main gauche — cercle bleu',
    category: 'symbol',
    color: '#2563eb',
  },
  {
    code: 'Z',
    name: 'Buzz (Z)',
    description: 'Rebond libre / roulement pressé',
    category: 'symbol',
    color: '#d97706',
  },
  {
    code: 'ghost',
    name: 'Ghost note',
    description: 'Note fantôme très faible — petit cercle',
    category: 'symbol',
    color: '#64748b',
  },
  {
    code: 'rimshot',
    name: 'Rimshot',
    description: 'Anneau + peau — cercle barré',
    category: 'symbol',
    color: '#b91c1c',
  },
  {
    code: 'cross',
    name: 'Cross-stick',
    description: 'Clac anneau — croix rouge',
    category: 'symbol',
    color: '#dc2626',
  },
  {
    code: 'stopped',
    name: 'Étouffé (+)',
    description: 'Son étouffé / bloqué à la main',
    category: 'symbol',
    color: '#18181b',
  },
  {
    code: 'S',
    name: 'Surdo (S)',
    description: 'Pupitre surdos (unisson)',
    category: 'symbol',
    color: '#0f766e',
  },
  {
    code: 'S1',
    name: 'Surdo 1',
    description: 'Surdo grave (marcação)',
    category: 'symbol',
    color: '#0f766e',
  },
  {
    code: 'S2',
    name: 'Surdo 2',
    description: 'Surdo médium (resposta)',
    category: 'symbol',
    color: '#0369a1',
  },
  {
    code: 'S3',
    name: 'Surdo 3',
    description: 'Surdo aigu (cortador / terceira)',
    category: 'symbol',
    color: '#4338ca',
  },
  {
    code: 'accent',
    name: 'Accent (>)',
    description: 'Frappe accentuée (+ fort)',
    category: 'modifier',
    color: '#18181b',
  },
  {
    code: 'whistle',
    name: 'Sifflet',
    description: 'Signal de sifflet au-dessus du temps',
    category: 'cue',
    color: '#0f172a',
  },
];

export const BLOCK_COLORS: Record<
  BlockColor,
  { label: string; bg: string; border: string; badgeBg: string; badgeText: string }
> = {
  amber: {
    label: 'Ambre (Fill)',
    bg: 'rgba(251, 191, 36, 0.14)',
    border: '#d97706',
    badgeBg: '#d97706',
    badgeText: '#ffffff',
  },
  rose: {
    label: 'Rose (Stop / Réponse)',
    bg: 'rgba(244, 63, 94, 0.12)',
    border: '#e11d48',
    badgeBg: '#e11d48',
    badgeText: '#ffffff',
  },
  sky: {
    label: 'Bleu (Appel)',
    bg: 'rgba(14, 165, 233, 0.12)',
    border: '#0284c7',
    badgeBg: '#0284c7',
    badgeText: '#ffffff',
  },
  emerald: {
    label: 'Vert (Relance)',
    bg: 'rgba(16, 185, 129, 0.12)',
    border: '#059669',
    badgeBg: '#059669',
    badgeText: '#ffffff',
  },
  violet: {
    label: 'Violet (Paradinha)',
    bg: 'rgba(139, 92, 246, 0.12)',
    border: '#7c3aed',
    badgeBg: '#7c3aed',
    badgeText: '#ffffff',
  },
};

export const SECTION_KINDS: { value: SectionKind; label: string }[] = [
  { value: 'intro', label: 'Intro' },
  { value: 'tourne', label: 'Tourne' },
  { value: 'variante', label: 'Variante' },
  { value: 'break', label: 'Break' },
  { value: 'qa', label: 'Questions / Réponses' },
  { value: 'outro', label: 'Outro' },
];

export const SUBDIVISIONS: { value: Subdivision; label: string }[] = [
  { value: 4, label: '4 doubles-croches (1 i et a)' },
  { value: 3, label: '3 ternaire (1 et a)' },
  { value: 2, label: '2 croches (1 et)' },
];
