import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const dataDir = path.resolve(import.meta.dirname, '..', 'data');
const catalogPath = path.join(dataDir, 'catalog.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));

assert.ok(catalog.updatedAt, 'catalog.updatedAt requis');
assert.ok(Array.isArray(catalog.songs) && catalog.songs.length >= 2, 'catalog.songs doit contenir au moins 2 morceaux');

const slugRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

for (const entry of catalog.songs) {
  assert.match(entry.id, slugRe, `ID invalide dans catalog: ${entry.id}`);
  assert.ok(entry.title, `title manquant pour ${entry.id}`);
  assert.ok(typeof entry.bpm === 'number' && entry.bpm >= 30 && entry.bpm <= 260, `bpm invalide pour ${entry.id}`);
  assert.ok(Array.isArray(entry.instruments) && entry.instruments.length > 0, `instruments manquants pour ${entry.id}`);

  const songPath = path.join(dataDir, entry.file);
  assert.ok(fs.existsSync(songPath), `Fichier introuvable: ${entry.file}`);

  const song = JSON.parse(fs.readFileSync(songPath, 'utf8'));
  assert.equal(song.id, entry.id, `ID divergent pour ${entry.file}`);
  assert.ok([2, 3, 4].includes(song.subdivision), `subdivision invalide pour ${song.id}`);
  assert.ok(Array.isArray(song.sections) && song.sections.length > 0, `sections vides pour ${song.id}`);

  const foundInstruments = new Set();
  for (const section of song.sections) {
    assert.ok(section.id && section.title, `Section invalide dans ${song.id}`);
    const maxSteps = section.beats * song.subdivision;
    for (const track of section.tracks) {
      foundInstruments.add(track.instrument);
      for (const step of track.steps) {
        assert.ok(
          Number.isInteger(step.index) && step.index >= 0 && step.index < maxSteps,
          `step.index ${step.index} hors limites [0..${maxSteps - 1}] dans ${song.id}/${section.id}/${track.instrument}`
        );
        assert.ok(typeof step.symbol === 'string' && step.symbol.length > 0, 'step.symbol manquant');
      }
    }
    for (const block of section.blocks ?? []) {
      assert.ok(block.start >= 0 && block.end > block.start && block.end <= maxSteps, `Block hors limites dans ${song.id}/${section.id}`);
    }
  }

  for (const inst of entry.instruments) {
    assert.ok(foundInstruments.has(inst), `Instrument "${inst}" listé dans catalog.json mais absent de ${song.id}`);
  }
}

console.log(`OK: catalog.json et ${catalog.songs.length} morceaux validés avec succès.`);
