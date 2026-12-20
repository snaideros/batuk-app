import type { Subdivision } from './types';

/**
 * Retourne le libellé de comptage pour une subdivision donnée au sein d'un temps.
 * - 4 doubles-croches : "1", "i", "et", "a"
 * - 3 ternaire        : "1", "et", "a"
 * - 2 croches         : "1", "et"
 */
export function getCountLabel(beatNumber: number, subIndex: number, subdivision: Subdivision): string {
  if (subIndex === 0) return String(beatNumber);
  if (subdivision === 4) {
    return subIndex === 1 ? 'i' : subIndex === 2 ? 'et' : 'a';
  }
  if (subdivision === 3) {
    return subIndex === 1 ? 'et' : 'a';
  }
  return 'et';
}

export function getFootForBeat(beatIndex: number): 'left' | 'right' {
  return beatIndex % 2 === 0 ? 'left' : 'right';
}

export function slugifySongId(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
