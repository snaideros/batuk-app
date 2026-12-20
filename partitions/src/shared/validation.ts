import type { Song } from './types';

export const SONG_ID_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateSong(input: unknown): ValidationResult {
  const errors: string[] = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Le document doit être un objet JSON.'] };
  }

  const song = input as Partial<Song>;

  if (typeof song.id !== 'string' || !SONG_ID_REGEX.test(song.id) || song.id.length < 2 || song.id.length > 80) {
    errors.push('Identifiant "id" invalide (slug alphanumérique minuscules avec tirets, 2 à 80 caractères).');
  }
  if (typeof song.title !== 'string' || song.title.trim().length === 0) {
    errors.push('Le champ "title" est requis.');
  }
  if (typeof song.bpm !== 'number' || !Number.isFinite(song.bpm) || song.bpm < 30 || song.bpm > 260) {
    errors.push('Le tempo "bpm" doit être un nombre entre 30 et 260.');
  }
  if (song.subdivision !== 2 && song.subdivision !== 3 && song.subdivision !== 4) {
    errors.push('La "subdivision" doit valoir 2, 3 ou 4.');
  }
  if (!Array.isArray(song.sections) || song.sections.length === 0) {
    errors.push('Le morceau doit contenir au moins une section dans "sections".');
  } else {
    song.sections.forEach((sec, si) => {
      if (!sec || typeof sec !== 'object') {
        errors.push(`Section #${si + 1} invalide.`);
        return;
      }
      if (typeof sec.id !== 'string' || sec.id.trim().length === 0) {
        errors.push(`Section #${si + 1} : "id" manquant.`);
      }
      if (typeof sec.title !== 'string' || sec.title.trim().length === 0) {
        errors.push(`Section #${si + 1} : "title" manquant.`);
      }
      if (typeof sec.beats !== 'number' || !Number.isInteger(sec.beats) || sec.beats < 1 || sec.beats > 64) {
        errors.push(`Section "${sec.title || si + 1}" : "beats" doit être un entier entre 1 et 64.`);
      }
      if (typeof sec.rowsPerLine !== 'number' || !Number.isInteger(sec.rowsPerLine) || sec.rowsPerLine < 1 || sec.rowsPerLine > 8) {
        errors.push(`Section "${sec.title || si + 1}" : "rowsPerLine" doit être un entier entre 1 et 8.`);
      }
      if (!Array.isArray(sec.tracks)) {
        errors.push(`Section "${sec.title || si + 1}" : "tracks" doit être un tableau.`);
      } else {
        const maxSteps = sec.beats * (song.subdivision ?? 4);
        sec.tracks.forEach((tr, ti) => {
          if (!tr || typeof tr !== 'object' || typeof tr.instrument !== 'string' || !tr.instrument.trim()) {
            errors.push(`Section "${sec.title || si + 1}", piste #${ti + 1} : "instrument" manquant.`);
          }
          if (!Array.isArray(tr?.steps)) {
            errors.push(`Section "${sec.title || si + 1}", piste "${tr?.label || ti + 1}" : "steps" doit être un tableau.`);
          } else {
            tr.steps.forEach((st) => {
              if (!st || typeof st.index !== 'number' || !Number.isInteger(st.index) || st.index < 0 || st.index >= maxSteps) {
                errors.push(`Section "${sec.title || si + 1}", piste "${tr.label}" : index de pas hors limites.`);
              }
              if (!st || typeof st.symbol !== 'string' || st.symbol.trim().length === 0) {
                errors.push(`Section "${sec.title || si + 1}", piste "${tr.label}" : symbole manquant.`);
              }
            });
          }
        });
      }
    });
  }

  return { valid: errors.length === 0, errors };
}

export function extractSongInstruments(song: Song): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const section of song.sections) {
    for (const track of section.tracks) {
      if (!seen.has(track.instrument)) {
        seen.add(track.instrument);
        ordered.push(track.instrument);
      }
    }
  }
  return ordered;
}
