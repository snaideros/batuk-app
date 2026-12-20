export type Subdivision = 2 | 3 | 4;

export type SectionKind = 'intro' | 'tourne' | 'variante' | 'break' | 'outro' | 'qa';

export type BlockColor = 'amber' | 'rose' | 'sky' | 'emerald' | 'violet';

export type SymbolCode =
  | 'R'
  | 'L'
  | 'Z'
  | 'ghost'
  | 'rimshot'
  | 'cross'
  | 'S'
  | 'S1'
  | 'S2'
  | 'S3'
  | 'stopped'
  | (string & {});

export type StepModifier =
  | 'accent'
  | 'stopped'
  | 'ghost'
  | 'buzz'
  | 's1'
  | 's2'
  | 's3'
  | (string & {});

export type StepCue = 'whistle' | (string & {});

export interface Step {
  index: number;
  symbol: SymbolCode;
  modifiers?: StepModifier[];
  cue?: StepCue;
  label?: string;
}

export interface Track {
  instrument: string;
  label: string;
  steps: Step[];
}

export interface HighlightBlock {
  start: number;
  end: number;
  label: string;
  color: BlockColor;
}

export interface Section {
  id: string;
  title: string;
  kind?: SectionKind;
  beats: number;
  rowsPerLine: number;
  showFootsteps: boolean;
  badge?: string;
  notes?: string;
  tracks: Track[];
  blocks?: HighlightBlock[];
}

export interface Song {
  id: string;
  title: string;
  subtitle?: string;
  style?: string;
  bpm: number;
  subdivision: Subdivision;
  notes?: string;
  updatedAt?: string;
  sections: Section[];
}

export interface CatalogSongEntry {
  id: string;
  title: string;
  subtitle?: string;
  style?: string;
  bpm: number;
  instruments: string[];
  file: string;
  updatedAt: string;
}

export interface Catalog {
  updatedAt: string;
  songs: CatalogSongEntry[];
}
