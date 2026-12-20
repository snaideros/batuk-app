import type { Song } from '../shared/types';
import sambaMaracatu from '../seed/samba-maracatu.json';
import sambaEnredo from '../seed/samba-enredo.json';

export interface RelaySettings {
  relayUrl: string;
  teamPassword: string;
}

export interface LocalWorkspace {
  songs: Song[];
  /** IDs des morceaux modifiés localement depuis la dernière publication */
  dirtyIds: string[];
  /** Timestamp updatedAt connu sur le serveur pour la détection de conflit */
  remoteVersions: Record<string, string>;
  lastSyncedAt?: string;
}

const WORKSPACE_KEY = 'batuk_workspace_v1';
const SETTINGS_KEY = 'batuk_relay_settings_v1';
const TAURI_STORE_FILE = 'batuk-app-store.json';

function isTauriEnv(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

async function getTauriStore() {
  const { load } = await import('@tauri-apps/plugin-store');
  return load(TAURI_STORE_FILE, { autoSave: true });
}

export function getSeedWorkspace(): LocalWorkspace {
  const songs = [sambaMaracatu as unknown as Song, sambaEnredo as unknown as Song];
  const remoteVersions: Record<string, string> = {};
  for (const s of songs) {
    if (s.updatedAt) remoteVersions[s.id] = s.updatedAt;
  }
  return {
    songs,
    dirtyIds: [],
    remoteVersions,
  };
}

export async function loadWorkspace(): Promise<LocalWorkspace> {
  if (isTauriEnv()) {
    try {
      const store = await getTauriStore();
      const saved = await store.get<LocalWorkspace>(WORKSPACE_KEY);
      if (saved && Array.isArray(saved.songs) && saved.songs.length > 0) {
        return saved;
      }
    } catch {
      // Fallback localStorage si store indisponible
    }
  }

  try {
    const raw = localStorage.getItem(WORKSPACE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalWorkspace;
      if (parsed && Array.isArray(parsed.songs) && parsed.songs.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore corrupted storage
  }

  return getSeedWorkspace();
}

export async function saveWorkspace(workspace: LocalWorkspace): Promise<void> {
  if (isTauriEnv()) {
    try {
      const store = await getTauriStore();
      await store.set(WORKSPACE_KEY, workspace);
      await store.save();
      return;
    } catch {
      // Fallback localStorage
    }
  }
  try {
    localStorage.setItem(WORKSPACE_KEY, JSON.stringify(workspace));
  } catch {
    // Quota exceeded
  }
}

export async function loadRelaySettings(): Promise<RelaySettings> {
  if (isTauriEnv()) {
    try {
      const store = await getTauriStore();
      const saved = await store.get<RelaySettings>(SETTINGS_KEY);
      if (saved) return saved;
    } catch {
      // Fallback
    }
  }

  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return JSON.parse(raw) as RelaySettings;
  } catch {
    // Ignore
  }

  return { relayUrl: '', teamPassword: '' };
}

export async function saveRelaySettings(settings: RelaySettings): Promise<void> {
  const cleaned: RelaySettings = {
    relayUrl: settings.relayUrl.trim().replace(/\/+$/, ''),
    teamPassword: settings.teamPassword.trim(),
  };

  if (isTauriEnv()) {
    try {
      const store = await getTauriStore();
      await store.set(SETTINGS_KEY, cleaned);
      await store.save();
      return;
    } catch {
      // Fallback
    }
  }

  localStorage.setItem(SETTINGS_KEY, JSON.stringify(cleaned));
}
