import type { Catalog, Song } from '../shared/types';
import type { RelaySettings } from './storage';

export interface PublishResult {
  ok: boolean;
  status: number;
  message: string;
  updatedAt?: string;
  commitUrl?: string | null;
  action?: 'created' | 'updated';
}

export async function publishSongToRelay(
  settings: RelaySettings,
  song: Song,
  expectedUpdatedAt?: string
): Promise<PublishResult> {
  const baseUrl = settings.relayUrl.trim().replace(/\/+$/, '');
  if (!baseUrl) {
    return {
      ok: false,
      status: 0,
      message: 'Veuillez renseigner l’URL du site/relais Netlify dans les Paramètres.',
    };
  }
  if (!settings.teamPassword.trim()) {
    return {
      ok: false,
      status: 0,
      message: 'Veuillez saisir le code d’accès équipe dans les Paramètres.',
    };
  }

  try {
    const res = await fetch(`${baseUrl}/api/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.teamPassword.trim()}`,
      },
      body: JSON.stringify({
        song,
        ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
      }),
    });

    let data: Record<string, unknown> = {};
    try {
      data = (await res.json()) as Record<string, unknown>;
    } catch {
      // Non-JSON response
    }

    if (res.status === 401) {
      return {
        ok: false,
        status: 401,
        message: 'Code d’accès équipe refusé (401). Vérifiez vos Paramètres.',
      };
    }

    if (res.status === 409) {
      return {
        ok: false,
        status: 409,
        message:
          (typeof data.error === 'string' && data.error) ||
          'Conflit de version : rafraîchissez depuis le serveur avant de republier.',
      };
    }

    if (!res.ok) {
      const details = Array.isArray(data.details) ? ` (${data.details.join(' ')})` : '';
      return {
        ok: false,
        status: res.status,
        message:
          ((typeof data.error === 'string' && data.error) ||
            `Erreur serveur (HTTP ${res.status}).`) + details,
      };
    }

    return {
      ok: true,
      status: res.status,
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
      commitUrl: typeof data.commitUrl === 'string' ? data.commitUrl : null,
      action: data.action === 'created' ? 'created' : 'updated',
      message:
        typeof data.message === 'string'
          ? data.message
          : `Partition « ${song.title} » publiée avec succès.`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      message: `Impossible de joindre le relais Netlify (hors-ligne ou URL invalide) : ${
        err instanceof Error ? err.message : String(err)
      }`,
    };
  }
}

export async function fetchSongsFromServer(
  relayUrl: string
): Promise<{ ok: true; songs: Song[]; catalogUpdatedAt: string } | { ok: false; message: string }> {
  const baseUrl = relayUrl.trim().replace(/\/+$/, '');
  if (!baseUrl) {
    return {
      ok: false,
      message: 'Veuillez renseigner l’URL Netlify dans les Paramètres avant de rafraîchir.',
    };
  }

  try {
    const catRes = await fetch(`${baseUrl}/data/catalog.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!catRes.ok) {
      return {
        ok: false,
        message: `Impossible de lire catalog.json (HTTP ${catRes.status}).`,
      };
    }
    const catalog = (await catRes.json()) as Catalog;
    const songs: Song[] = [];

    for (const entry of catalog.songs) {
      const songRes = await fetch(`${baseUrl}/data/${entry.file}?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (songRes.ok) {
        songs.push((await songRes.json()) as Song);
      }
    }

    return {
      ok: true,
      songs,
      catalogUpdatedAt: catalog.updatedAt || new Date().toISOString(),
    };
  } catch (err) {
    return {
      ok: false,
      message: `Erreur réseau lors du rafraîchissement : ${
        err instanceof Error ? err.message : String(err)
      }`,
    };
  }
}
