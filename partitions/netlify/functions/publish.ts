import crypto from 'node:crypto';
import type { Catalog, CatalogSongEntry, Song } from '../../src/shared/types.ts';
import { extractSongInstruments, SONG_ID_REGEX, validateSong } from '../../src/shared/validation.ts';

const MAX_BODY_BYTES = 512 * 1024; // 512 Ko

interface PublishPayload {
  song: Song;
  /** Optionnel : SHA GitHub connu par le client pour détecter un conflit */
  expectedUpdatedAt?: string;
}

interface GitHubFileResponse {
  sha: string;
  content: string;
  encoding: string;
}

interface GitHubPutResponse {
  content?: { sha?: string; html_url?: string };
  commit?: { sha?: string; html_url?: string };
}

function getCorsHeaders(): Record<string, string> {
  const origin = process.env.ALLOWED_ORIGIN || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json; charset=utf-8',
  };
}

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: getCorsHeaders(),
  });
}

function timingSafeCompare(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) {
    // Compare against dummy buffer to minimize length timing leak
    crypto.timingSafeEqual(a, a);
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

function parseBearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

function decodeBase64Json<T>(base64Content: string): T {
  const cleaned = base64Content.replace(/\s+/g, '');
  return JSON.parse(Buffer.from(cleaned, 'base64').toString('utf8')) as T;
}

function encodeBase64Json(data: unknown): string {
  return Buffer.from(`${JSON.stringify(data, null, 2)}\n`, 'utf8').toString('base64');
}

async function githubRequest(
  fetchImpl: typeof fetch,
  url: string,
  token: string,
  init: RequestInit = {}
): Promise<Response> {
  return fetchImpl(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'batuk-app-relay/1.0',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
  });
}

export interface PublishHandlerDeps {
  fetchImpl?: typeof fetch;
  now?: () => string;
  env?: NodeJS.ProcessEnv;
}

export async function handlePublishRequest(
  request: Request,
  deps: PublishHandlerDeps = {}
): Promise<Response> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const env = deps.env ?? process.env;
  const nowIso = (deps.now ?? (() => new Date().toISOString()))();

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: getCorsHeaders() });
  }

  if (request.method !== 'POST') {
    return jsonResponse(405, {
      error: 'Méthode non autorisée. Utilisez POST.',
    });
  }

  // 1. Vérifier la configuration serveur
  const teamPassword = env.TEAM_EDIT_PASSWORD;
  const githubToken = env.GITHUB_TOKEN;
  const owner = env.GITHUB_OWNER;
  const repo = env.GITHUB_REPO;
  const branch = env.GITHUB_BRANCH || 'main';

  if (!teamPassword || !githubToken || !owner || !repo) {
    return jsonResponse(500, {
      error:
        'Relais non configuré : vérifiez TEAM_EDIT_PASSWORD, GITHUB_TOKEN, GITHUB_OWNER et GITHUB_REPO.',
    });
  }

  // 2. Authentification Bearer
  const bearer = parseBearerToken(request.headers.get('authorization'));
  if (!bearer || !timingSafeCompare(bearer, teamPassword)) {
    return jsonResponse(401, {
      error: 'Code d’accès équipe invalide ou manquant.',
    });
  }

  // 3. Lecture & limite de taille du body
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
    return jsonResponse(413, {
      error: `Charge utile trop volumineuse (max ${MAX_BODY_BYTES / 1024} Ko).`,
    });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return jsonResponse(400, { error: 'JSON invalide.' });
  }

  // Accepte soit { song, expectedUpdatedAt }, soit directement l'objet Song
  let songCandidate: unknown;
  let expectedUpdatedAt: string | undefined;
  if (parsed && typeof parsed === 'object' && 'song' in parsed) {
    const wrapped = parsed as PublishPayload;
    songCandidate = wrapped.song;
    expectedUpdatedAt =
      typeof wrapped.expectedUpdatedAt === 'string' ? wrapped.expectedUpdatedAt : undefined;
  } else {
    songCandidate = parsed;
  }

  const validation = validateSong(songCandidate);
  if (!validation.valid) {
    return jsonResponse(400, {
      error: 'Partition invalide.',
      details: validation.errors,
    });
  }

  const songInput = songCandidate as Song;
  if (!SONG_ID_REGEX.test(songInput.id)) {
    return jsonResponse(400, { error: 'Identifiant de morceau invalide.' });
  }

  const songToSave: Song = {
    ...songInput,
    updatedAt: nowIso,
  };

  const baseUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents`;
  const songPath = `data/songs/${songToSave.id}.json`;
  const catalogPath = 'data/catalog.json';

  // 4. Récupérer le SHA actuel du morceau (s'il existe déjà)
  let existingSongSha: string | undefined;
  const getSongRes = await githubRequest(
    fetchImpl,
    `${baseUrl}/${songPath}?ref=${encodeURIComponent(branch)}`,
    githubToken
  );

  if (getSongRes.status === 200) {
    const existingFile = (await getSongRes.json()) as GitHubFileResponse;
    existingSongSha = existingFile.sha;

    if (expectedUpdatedAt) {
      try {
        const remoteSong = decodeBase64Json<Song>(existingFile.content);
        if (remoteSong.updatedAt && remoteSong.updatedAt !== expectedUpdatedAt) {
          return jsonResponse(409, {
            error:
              'Conflit de version : ce morceau a été modifié sur le serveur depuis votre dernier rafraîchissement.',
            remoteUpdatedAt: remoteSong.updatedAt,
          });
        }
      } catch {
        // Ignore si le fichier distant n'est pas décodable
      }
    }
  } else if (getSongRes.status !== 404) {
    const detail = await getSongRes.text();
    return jsonResponse(502, {
      error: `Erreur GitHub lors de la lecture du morceau (HTTP ${getSongRes.status}).`,
      detail: detail.slice(0, 300),
    });
  }

  // 5. Créer ou mettre à jour data/songs/<id>.json
  const commitVerb = existingSongSha ? 'update' : 'add';
  const putSongRes = await githubRequest(fetchImpl, `${baseUrl}/${songPath}`, githubToken, {
    method: 'PUT',
    body: JSON.stringify({
      message: `feat: ${commitVerb} ${songToSave.title} (via Batuk App)`,
      content: encodeBase64Json(songToSave),
      branch,
      ...(existingSongSha ? { sha: existingSongSha } : {}),
    }),
  });

  if (!putSongRes.ok) {
    const detail = await putSongRes.text();
    return jsonResponse(502, {
      error: `Erreur GitHub lors de l'enregistrement du morceau (HTTP ${putSongRes.status}).`,
      detail: detail.slice(0, 300),
    });
  }

  const putSongData = (await putSongRes.json()) as GitHubPutResponse;

  // 6. Mettre à jour data/catalog.json
  let catalog: Catalog = { updatedAt: nowIso, songs: [] };
  let existingCatalogSha: string | undefined;

  const getCatalogRes = await githubRequest(
    fetchImpl,
    `${baseUrl}/${catalogPath}?ref=${encodeURIComponent(branch)}`,
    githubToken
  );

  if (getCatalogRes.status === 200) {
    const existingCatalogFile = (await getCatalogRes.json()) as GitHubFileResponse;
    existingCatalogSha = existingCatalogFile.sha;
    try {
      catalog = decodeBase64Json<Catalog>(existingCatalogFile.content);
      if (!Array.isArray(catalog.songs)) catalog.songs = [];
    } catch {
      catalog = { updatedAt: nowIso, songs: [] };
    }
  } else if (getCatalogRes.status !== 404) {
    const detail = await getCatalogRes.text();
    return jsonResponse(502, {
      error: `Morceau enregistré mais erreur GitHub lors de la lecture de catalog.json (HTTP ${getCatalogRes.status}).`,
      detail: detail.slice(0, 300),
    });
  }

  const newEntry: CatalogSongEntry = {
    id: songToSave.id,
    title: songToSave.title,
    ...(songToSave.subtitle ? { subtitle: songToSave.subtitle } : {}),
    ...(songToSave.style ? { style: songToSave.style } : {}),
    bpm: songToSave.bpm,
    instruments: extractSongInstruments(songToSave),
    file: `songs/${songToSave.id}.json`,
    updatedAt: nowIso,
  };

  const nextSongs = catalog.songs.filter((s) => s.id !== newEntry.id);
  nextSongs.push(newEntry);
  nextSongs.sort((a, b) => a.title.localeCompare(b.title, 'fr'));

  const updatedCatalog: Catalog = {
    updatedAt: nowIso,
    songs: nextSongs,
  };

  const putCatalogRes = await githubRequest(fetchImpl, `${baseUrl}/${catalogPath}`, githubToken, {
    method: 'PUT',
    body: JSON.stringify({
      message: `chore: update catalog.json for ${songToSave.title} (via Batuk App)`,
      content: encodeBase64Json(updatedCatalog),
      branch,
      ...(existingCatalogSha ? { sha: existingCatalogSha } : {}),
    }),
  });

  if (!putCatalogRes.ok) {
    const detail = await putCatalogRes.text();
    return jsonResponse(502, {
      error: `Morceau enregistré mais erreur GitHub lors de la mise à jour de catalog.json (HTTP ${putCatalogRes.status}).`,
      detail: detail.slice(0, 300),
    });
  }

  return jsonResponse(200, {
    ok: true,
    id: songToSave.id,
    title: songToSave.title,
    action: existingSongSha ? 'updated' : 'created',
    updatedAt: nowIso,
    sha: putSongData.content?.sha ?? null,
    commitUrl: putSongData.commit?.html_url ?? null,
    message: `Partition « ${songToSave.title} » publiée avec succès. Le site public se mettra à jour automatiquement.`,
  });
}

export default async function handler(request: Request): Promise<Response> {
  return handlePublishRequest(request);
}
