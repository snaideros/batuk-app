import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { handlePublishRequest } from '../netlify/functions/publish.ts';

const sampleSong = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, '..', 'data', 'songs', 'samba-maracatu.json'), 'utf8')
);
const sampleCatalog = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, '..', 'data', 'catalog.json'), 'utf8')
);

const env = {
  TEAM_EDIT_PASSWORD: 'super-secret-code-123',
  GITHUB_TOKEN: 'ghp_test_token',
  GITHUB_OWNER: 'batuk-org',
  GITHUB_REPO: 'batuk-partitions',
  GITHUB_BRANCH: 'main',
};

// 1. CORS OPTIONS -> 204
{
  const res = await handlePublishRequest(
    new Request('https://example.netlify.app/api/publish', { method: 'OPTIONS' }),
    { env }
  );
  assert.equal(res.status, 204);
}

// 2. Method GET -> 405
{
  const res = await handlePublishRequest(
    new Request('https://example.netlify.app/api/publish', { method: 'GET' }),
    { env }
  );
  assert.equal(res.status, 405);
}

// 3. Wrong password -> 401
{
  const res = await handlePublishRequest(
    new Request('https://example.netlify.app/api/publish', {
      method: 'POST',
      headers: { Authorization: 'Bearer mauvais-code', 'Content-Type': 'application/json' },
      body: JSON.stringify({ song: sampleSong }),
    }),
    { env }
  );
  assert.equal(res.status, 401);
}

// 4. Invalid slug -> 400
{
  const badSong = { ...sampleSong, id: '../hack/attempt' };
  const res = await handlePublishRequest(
    new Request('https://example.netlify.app/api/publish', {
      method: 'POST',
      headers: { Authorization: 'Bearer super-secret-code-123', 'Content-Type': 'application/json' },
      body: JSON.stringify({ song: badSong }),
    }),
    { env }
  );
  assert.equal(res.status, 400);
}

// 5. Conflict detection -> 409
{
  const mockFetch = async (url) => {
    if (String(url).includes('data/songs/samba-maracatu.json')) {
      return new Response(
        JSON.stringify({
          sha: 'song-sha-1',
          encoding: 'base64',
          content: Buffer.from(JSON.stringify({ ...sampleSong, updatedAt: '2026-12-20T10:00:00Z' })).toString('base64'),
        }),
        { status: 200 }
      );
    }
    throw new Error(`Unexpected call: ${url}`);
  };
  const res = await handlePublishRequest(
    new Request('https://example.netlify.app/api/publish', {
      method: 'POST',
      headers: { Authorization: 'Bearer super-secret-code-123', 'Content-Type': 'application/json' },
      body: JSON.stringify({ song: sampleSong, expectedUpdatedAt: '2026-12-20T08:00:00Z' }),
    }),
    { env, fetchImpl: mockFetch, now: () => '2026-12-20T11:00:00Z' }
  );
  assert.equal(res.status, 409);
}

// 6. Happy path update song + catalog -> 200
{
  const calls = [];
  const mockFetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    if (init.method === 'PUT' && String(url).includes('data/songs/samba-maracatu.json')) {
      return new Response(
        JSON.stringify({
          content: { sha: 'new-song-sha' },
          commit: { html_url: 'https://github.com/batuk-org/batuk-partitions/commit/abc123' },
        }),
        { status: 200 }
      );
    }
    if (init.method === 'PUT' && String(url).includes('data/catalog.json')) {
      return new Response(JSON.stringify({ content: { sha: 'new-cat-sha' } }), { status: 200 });
    }
    if (String(url).includes('data/songs/samba-maracatu.json')) {
      return new Response(
        JSON.stringify({
          sha: 'old-song-sha',
          encoding: 'base64',
          content: Buffer.from(JSON.stringify(sampleSong)).toString('base64'),
        }),
        { status: 200 }
      );
    }
    if (String(url).includes('data/catalog.json')) {
      return new Response(
        JSON.stringify({
          sha: 'old-cat-sha',
          encoding: 'base64',
          content: Buffer.from(JSON.stringify(sampleCatalog)).toString('base64'),
        }),
        { status: 200 }
      );
    }
    throw new Error(`Unexpected call: ${url}`);
  };

  const updated = { ...sampleSong, bpm: 106 };
  const res = await handlePublishRequest(
    new Request('https://example.netlify.app/api/publish', {
      method: 'POST',
      headers: { Authorization: 'Bearer super-secret-code-123', 'Content-Type': 'application/json' },
      body: JSON.stringify({ song: updated, expectedUpdatedAt: sampleSong.updatedAt }),
    }),
    { env, fetchImpl: mockFetch, now: () => '2026-12-20T12:00:00Z' }
  );

  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.ok, true);
  assert.equal(json.action, 'updated');
  assert.equal(json.commitUrl, 'https://github.com/batuk-org/batuk-partitions/commit/abc123');
  assert.equal(calls.length, 4);

  const putSong = calls[1];
  assert.equal(putSong.body.sha, 'old-song-sha');
  assert.match(putSong.body.message, /update Samba Maracatu/);

  const putCat = calls[3];
  assert.equal(putCat.body.sha, 'old-cat-sha');
  const decodedCat = JSON.parse(Buffer.from(putCat.body.content, 'base64').toString('utf8'));
  const entry = decodedCat.songs.find((s) => s.id === 'samba-maracatu');
  assert.equal(entry.bpm, 106);
  assert.equal(entry.updatedAt, '2026-12-20T12:00:00Z');
}

console.log('OK: Tous les tests du relais Netlify publish.ts ont réussi (6/6).');
