import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Drum,
  Eraser,
  Eye,
  PenTool,
  Plus,
  Printer,
  RefreshCw,
  Send,
  Settings,
  Trash2,
  Upload,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  BLOCK_COLORS,
  getInstrumentDef,
  INSTRUMENTS,
  SECTION_KINDS,
  SUBDIVISIONS,
  SYMBOL_PALETTE,
} from './shared/constants';
import { slugifySongId } from './shared/counting';
import type {
  BlockColor,
  Section,
  SectionKind,
  Song,
  Step,
  Subdivision,
  Track,
} from './shared/types';
import { ScoreView } from './renderer/ScoreView';
import { SymbolGlyph, WhistleIcon } from './renderer/SymbolGlyph';
import {
  getSeedWorkspace,
  loadRelaySettings,
  loadWorkspace,
  saveRelaySettings,
  saveWorkspace,
  type LocalWorkspace,
  type RelaySettings,
} from './lib/storage';
import { fetchSongsFromServer, publishSongToRelay } from './lib/relay';
import { SettingsModal } from './components/SettingsModal';

type ToolMode =
  | { kind: 'symbol'; code: string }
  | { kind: 'modifier'; code: 'accent' | 'stopped' | 's1' | 's2' | 's3' }
  | { kind: 'cue'; code: 'whistle' }
  | { kind: 'block'; label: string; color: BlockColor }
  | { kind: 'eraser' };

type Toast = { type: 'success' | 'error' | 'info'; message: string } | null;

function createEmptySection(kind: SectionKind, subdivision: Subdivision): Section {
  const defaultTitle =
    kind === 'intro'
      ? 'Intro'
      : kind === 'tourne'
        ? 'Tourne principale'
        : kind === 'variante'
          ? 'Variante'
          : kind === 'break'
            ? 'Break'
            : kind === 'qa'
              ? 'Questions / Réponses'
              : 'Outro';

  return {
    id: `sec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title: defaultTitle,
    kind,
    beats: 4,
    rowsPerLine: 4,
    showFootsteps: true,
    badge: kind === 'break' ? 'B1' : kind === 'outro' ? 'F' : '1',
    tracks: [
      { instrument: 'caixa', label: getInstrumentDef('caixa').label, steps: [] },
      { instrument: 'surdo1', label: getInstrumentDef('surdo1').label, steps: [] },
    ],
    blocks: [],
  };
}

function createNewSong(existingIds: string[]): Song {
  let base = 'nouveau-morceau';
  let id = base;
  let counter = 2;
  while (existingIds.includes(id)) {
    id = `${base}-${counter++}`;
  }
  return {
    id,
    title: counter === 2 ? 'Nouveau morceau' : `Nouveau morceau ${counter - 1}`,
    subtitle: 'Batucada',
    style: 'Samba',
    bpm: 108,
    subdivision: 4,
    notes: '',
    sections: [createEmptySection('intro', 4)],
  };
}

export const App: React.FC = () => {
  const [workspace, setWorkspace] = useState<LocalWorkspace>(() => getSeedWorkspace());
  const [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState<RelaySettings>({ relayUrl: '', teamPassword: '' });
  const [selectedSongId, setSelectedSongId] = useState<string>('');
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [activeTool, setActiveTool] = useState<ToolMode>({ kind: 'symbol', code: 'R' });
  const [blockStart, setBlockStart] = useState<{ sectionId: string; stepIndex: number } | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [newInstrumentId, setNewInstrumentId] = useState('repinique');
  const [newSectionKind, setNewSectionKind] = useState<SectionKind>('break');
  const [newBlockLabel, setNewBlockLabel] = useState('Fill');
  const [newBlockColor, setNewBlockColor] = useState<BlockColor>('amber');
  const [busy, setBusy] = useState<'publish' | 'refresh' | null>(null);
  const [toast, setToast] = useState<Toast>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
    window.clearTimeout((window as unknown as { __btkToast?: number }).__btkToast);
    (window as unknown as { __btkToast?: number }).__btkToast = window.setTimeout(
      () => setToast(null),
      4500
    );
  };

  // Load workspace & settings from local storage / Tauri store
  useEffect(() => {
    let active = true;
    Promise.all([loadWorkspace(), loadRelaySettings()]).then(([ws, st]) => {
      if (!active) return;
      setWorkspace(ws);
      setSettings(st);
      setSelectedSongId(ws.songs[0]?.id ?? '');
      setActiveSectionId(ws.songs[0]?.sections[0]?.id ?? null);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Auto-save locally whenever workspace changes
  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(() => {
      saveWorkspace(workspace);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [workspace, loaded]);

  const activeSong = useMemo(
    () => workspace.songs.find((s) => s.id === selectedSongId) ?? workspace.songs[0] ?? null,
    [workspace.songs, selectedSongId]
  );

  const activeSection = useMemo(
    () =>
      activeSong?.sections.find((sec) => sec.id === activeSectionId) ??
      activeSong?.sections[0] ??
      null,
    [activeSong, activeSectionId]
  );

  const isDirty = (id: string) => workspace.dirtyIds.includes(id);

  const updateSong = (songId: string, updater: (song: Song) => Song) => {
    setWorkspace((prev) => ({
      ...prev,
      songs: prev.songs.map((s) => (s.id === songId ? updater(s) : s)),
      dirtyIds: prev.dirtyIds.includes(songId) ? prev.dirtyIds : [...prev.dirtyIds, songId],
    }));
  };

  const updateSection = (songId: string, sectionId: string, updater: (sec: Section) => Section) => {
    updateSong(songId, (song) => ({
      ...song,
      sections: song.sections.map((sec) => (sec.id === sectionId ? updater(sec) : sec)),
    }));
  };

  // Song CRUD
  const handleCreateSong = () => {
    const newSong = createNewSong(workspace.songs.map((s) => s.id));
    setWorkspace((prev) => ({
      ...prev,
      songs: [newSong, ...prev.songs],
      dirtyIds: [...prev.dirtyIds, newSong.id],
    }));
    setSelectedSongId(newSong.id);
    setActiveSectionId(newSong.sections[0].id);
    setMode('edit');
    showToast('info', `Nouveau morceau « ${newSong.title} » créé localement.`);
  };

  const handleDuplicateSong = () => {
    if (!activeSong) return;
    const baseId = slugifySongId(`${activeSong.id}-copie`) || 'copie';
    let id = baseId;
    let i = 2;
    const existing = new Set(workspace.songs.map((s) => s.id));
    while (existing.has(id)) id = `${baseId}-${i++}`;

    const copy: Song = {
      ...structuredClone(activeSong),
      id,
      title: `${activeSong.title} (copie)`,
      updatedAt: undefined,
    };
    setWorkspace((prev) => ({
      ...prev,
      songs: [copy, ...prev.songs],
      dirtyIds: [...prev.dirtyIds, copy.id],
    }));
    setSelectedSongId(copy.id);
    setActiveSectionId(copy.sections[0]?.id ?? null);
    showToast('info', `Copie « ${copy.title} » créée.`);
  };

  const handleDeleteSong = () => {
    if (!activeSong) return;
    if (workspace.songs.length <= 1) {
      showToast('error', 'Impossible de supprimer le dernier morceau.');
      return;
    }
    if (!window.confirm(`Supprimer localement « ${activeSong.title} » ?`)) return;
    const remaining = workspace.songs.filter((s) => s.id !== activeSong.id);
    setWorkspace((prev) => ({
      ...prev,
      songs: remaining,
      dirtyIds: prev.dirtyIds.filter((id) => id !== activeSong.id),
    }));
    setSelectedSongId(remaining[0].id);
    setActiveSectionId(remaining[0].sections[0]?.id ?? null);
    showToast('info', `« ${activeSong.title} » supprimé de l’espace local.`);
  };

  // Rename title (keep slug safe if newly created / unpublished)
  const handleTitleChange = (title: string) => {
    if (!activeSong) return;
    updateSong(activeSong.id, (s) => ({ ...s, title }));
  };

  const handleSlugChange = (raw: string) => {
    if (!activeSong) return;
    const newId = slugifySongId(raw);
    if (!newId || workspace.songs.some((s) => s.id === newId && s.id !== activeSong.id)) return;
    const oldId = activeSong.id;
    setWorkspace((prev) => ({
      ...prev,
      songs: prev.songs.map((s) => (s.id === oldId ? { ...s, id: newId } : s)),
      dirtyIds: prev.dirtyIds.map((id) => (id === oldId ? newId : id)),
    }));
    setSelectedSongId(newId);
  };

  // Section CRUD
  const handleAddSection = () => {
    if (!activeSong) return;
    const sec = createEmptySection(newSectionKind, activeSong.subdivision);
    updateSong(activeSong.id, (s) => ({ ...s, sections: [...s.sections, sec] }));
    setActiveSectionId(sec.id);
  };

  const handleDuplicateSection = (sec: Section) => {
    if (!activeSong) return;
    const copy: Section = {
      ...structuredClone(sec),
      id: `sec-${Date.now().toString(36)}`,
      title: `${sec.title} (copie)`,
    };
    updateSong(activeSong.id, (s) => {
      const idx = s.sections.findIndex((x) => x.id === sec.id);
      const next = [...s.sections];
      next.splice(idx + 1, 0, copy);
      return { ...s, sections: next };
    });
    setActiveSectionId(copy.id);
  };

  const handleMoveSection = (secId: string, dir: -1 | 1) => {
    if (!activeSong) return;
    updateSong(activeSong.id, (s) => {
      const idx = s.sections.findIndex((x) => x.id === secId);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= s.sections.length) return s;
      const next = [...s.sections];
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...s, sections: next };
    });
  };

  const handleDeleteSection = (secId: string) => {
    if (!activeSong) return;
    if (activeSong.sections.length <= 1) {
      showToast('error', 'Un morceau doit contenir au moins une section.');
      return;
    }
    updateSong(activeSong.id, (s) => ({
      ...s,
      sections: s.sections.filter((x) => x.id !== secId),
    }));
    const nextSec = activeSong.sections.find((x) => x.id !== secId);
    setActiveSectionId(nextSec?.id ?? null);
  };

  // Track CRUD
  const handleAddTrack = (instrumentId: string) => {
    if (!activeSong || !activeSection) return;
    const def = getInstrumentDef(instrumentId);
    const newTrack: Track = { instrument: def.id, label: def.label, steps: [] };
    updateSection(activeSong.id, activeSection.id, (sec) => ({
      ...sec,
      tracks: [...sec.tracks, newTrack],
    }));
  };

  const handleDeleteTrack = (trackIndex: number) => {
    if (!activeSong || !activeSection) return;
    if (activeSection.tracks.length <= 1) {
      showToast('error', 'Une section doit garder au moins une piste.');
      return;
    }
    updateSection(activeSong.id, activeSection.id, (sec) => ({
      ...sec,
      tracks: sec.tracks.filter((_, i) => i !== trackIndex),
    }));
  };

  // Interactive grid painting
  const applyToolToCell = (
    sectionId: string,
    trackIndex: number,
    stepIndex: number,
    isDrag: boolean
  ) => {
    if (!activeSong) return;
    setActiveSectionId(sectionId);

    // Block tool (click start -> click end)
    if (activeTool.kind === 'block') {
      if (isDrag) return;
      if (!blockStart || blockStart.sectionId !== sectionId) {
        setBlockStart({ sectionId, stepIndex });
        showToast('info', `Début de zone « ${activeTool.label} » fixé au pas ${stepIndex + 1}. Cliquez la fin.`);
        return;
      }
      const start = Math.min(blockStart.stepIndex, stepIndex);
      const end = Math.max(blockStart.stepIndex, stepIndex) + 1;
      updateSection(activeSong.id, sectionId, (sec) => ({
        ...sec,
        blocks: [
          ...(sec.blocks ?? []),
          { start, end, label: activeTool.label || 'Fill', color: activeTool.color },
        ],
      }));
      setBlockStart(null);
      showToast('success', `Zone « ${activeTool.label} » ajoutée.`);
      return;
    }

    updateSection(activeSong.id, sectionId, (sec) => {
      const tracks = sec.tracks.map((track, ti) => {
        if (ti !== trackIndex) return track;
        const existingIdx = track.steps.findIndex((st) => st.index === stepIndex);
        const existing = existingIdx >= 0 ? track.steps[existingIdx] : null;
        const nextSteps = [...track.steps];

        if (activeTool.kind === 'eraser') {
          if (existingIdx >= 0) nextSteps.splice(existingIdx, 1);
          return { ...track, steps: nextSteps };
        }

        if (activeTool.kind === 'symbol') {
          if (!isDrag && existing && existing.symbol === activeTool.code) {
            // Second direct click removes same symbol
            nextSteps.splice(existingIdx, 1);
          } else {
            const newStep: Step = {
              index: stepIndex,
              symbol: activeTool.code,
              modifiers: existing?.modifiers ?? [],
              ...(existing?.cue ? { cue: existing.cue } : {}),
            };
            if (existingIdx >= 0) nextSteps[existingIdx] = newStep;
            else nextSteps.push(newStep);
          }
          nextSteps.sort((a, b) => a.index - b.index);
          return { ...track, steps: nextSteps };
        }

        if (activeTool.kind === 'modifier') {
          if (!existing) {
            // If cell empty and user clicks accent/stopped/s1..3, place R or Surdo automatically
            const baseSym =
              activeTool.code === 's1'
                ? 'S1'
                : activeTool.code === 's2'
                  ? 'S2'
                  : activeTool.code === 's3'
                    ? 'S3'
                    : activeTool.code === 'stopped'
                      ? 'stopped'
                      : 'R';
            nextSteps.push({
              index: stepIndex,
              symbol: baseSym,
              modifiers: activeTool.code === 'accent' ? ['accent'] : [],
            });
          } else {
            const mods = new Set(existing.modifiers ?? []);
            if (mods.has(activeTool.code)) {
              mods.delete(activeTool.code);
            } else {
              if (activeTool.code === 's1' || activeTool.code === 's2' || activeTool.code === 's3') {
                mods.delete('s1');
                mods.delete('s2');
                mods.delete('s3');
              }
              mods.add(activeTool.code);
            }
            nextSteps[existingIdx] = { ...existing, modifiers: Array.from(mods) };
          }
          nextSteps.sort((a, b) => a.index - b.index);
          return { ...track, steps: nextSteps };
        }

        if (activeTool.kind === 'cue') {
          if (!existing) {
            nextSteps.push({ index: stepIndex, symbol: 'R', modifiers: ['accent'], cue: 'whistle' });
          } else {
            const nextCue = existing.cue === 'whistle' ? undefined : 'whistle';
            const updated: Step = { ...existing };
            if (nextCue) updated.cue = nextCue;
            else delete updated.cue;
            nextSteps[existingIdx] = updated;
          }
          nextSteps.sort((a, b) => a.index - b.index);
          return { ...track, steps: nextSteps };
        }

        return track;
      });
      return { ...sec, tracks };
    });
  };

  // Refresh from server
  const handleRefreshFromServer = async () => {
    if (!settings.relayUrl) {
      setShowSettings(true);
      showToast('info', 'Configurez d’abord l’URL du site Netlify.');
      return;
    }
    setBusy('refresh');
    const result = await fetchSongsFromServer(settings.relayUrl);
    setBusy(null);

    if (!result.ok) {
      showToast('error', result.message);
      return;
    }

    const remoteVersions: Record<string, string> = {};
    for (const s of result.songs) {
      if (s.updatedAt) remoteVersions[s.id] = s.updatedAt;
    }

    setWorkspace((prev) => {
      // Préserve les morceaux modifiés localement non publiés
      const localDirty = prev.songs.filter((s) => prev.dirtyIds.includes(s.id));
      const mergedMap = new Map<string, Song>();
      for (const s of result.songs) mergedMap.set(s.id, s);
      for (const s of localDirty) mergedMap.set(s.id, s);
      const merged = Array.from(mergedMap.values());
      return {
        songs: merged,
        dirtyIds: prev.dirtyIds.filter((id) => mergedMap.has(id)),
        remoteVersions,
        lastSyncedAt: new Date().toISOString(),
      };
    });

    showToast('success', `${result.songs.length} partition(s) récupérée(s) depuis le serveur.`);
  };

  // Publish active song
  const handlePublishSong = async () => {
    if (!activeSong) return;
    if (!settings.relayUrl || !settings.teamPassword) {
      setShowSettings(true);
      showToast('info', 'Saisissez l’URL Netlify et le code équipe pour publier.');
      return;
    }

    setBusy('publish');
    const res = await publishSongToRelay(
      settings,
      activeSong,
      workspace.remoteVersions[activeSong.id]
    );
    setBusy(null);

    if (!res.ok) {
      showToast('error', res.message);
      return;
    }

    setWorkspace((prev) => ({
      ...prev,
      songs: prev.songs.map((s) =>
        s.id === activeSong.id ? { ...s, updatedAt: res.updatedAt ?? s.updatedAt } : s
      ),
      dirtyIds: prev.dirtyIds.filter((id) => id !== activeSong.id),
      remoteVersions: {
        ...prev.remoteVersions,
        [activeSong.id]: res.updatedAt ?? new Date().toISOString(),
      },
    }));

    showToast('success', res.message);
  };

  // JSON Export / Import backup
  const handleExportJson = () => {
    if (!activeSong) return;
    const blob = new Blob([JSON.stringify(activeSong, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeSong.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Song;
      if (!parsed.id || !parsed.title || !Array.isArray(parsed.sections)) {
        throw new Error('Format de partition JSON invalide.');
      }
      setWorkspace((prev) => {
        const exists = prev.songs.some((s) => s.id === parsed.id);
        return {
          ...prev,
          songs: exists
            ? prev.songs.map((s) => (s.id === parsed.id ? parsed : s))
            : [parsed, ...prev.songs],
          dirtyIds: prev.dirtyIds.includes(parsed.id) ? prev.dirtyIds : [...prev.dirtyIds, parsed.id],
        };
      });
      setSelectedSongId(parsed.id);
      setActiveSectionId(parsed.sections[0]?.id ?? null);
      showToast('success', `Partition « ${parsed.title} » importée.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Erreur d’import JSON.');
    }
  };

  const handleSaveSettings = async (next: RelaySettings) => {
    await saveRelaySettings(next);
    setSettings(next);
    setShowSettings(false);
    showToast('success', 'Paramètres enregistrés localement.');
  };

  return (
    <div className="dk-shell">
      {/* Top toolbar */}
      <header className="dk-topbar no-print">
        <div className="dk-brand">
          <span className="dk-brand-mark">
            <Drum size={18} strokeWidth={2.5} />
          </span>
          <div>
            <div className="dk-brand-name">Batuk App</div>
            <div className="dk-brand-sub">Studio d’édition • Hors-ligne</div>
          </div>
        </div>

        <div className="dk-mode-switch" role="tablist">
          <button
            type="button"
            className={`dk-mode-btn ${mode === 'edit' ? 'active' : ''}`}
            onClick={() => setMode('edit')}
          >
            <PenTool size={15} /> Éditer
          </button>
          <button
            type="button"
            className={`dk-mode-btn ${mode === 'preview' ? 'active' : ''}`}
            onClick={() => setMode('preview')}
          >
            <Eye size={15} /> Prévisualiser
          </button>
        </div>

        <div className="dk-topbar-actions">
          <button
            type="button"
            className="dk-btn dk-btn-dark"
            onClick={handleRefreshFromServer}
            disabled={busy !== null}
            title="Récupérer la dernière version depuis Netlify"
          >
            <RefreshCw size={15} className={busy === 'refresh' ? 'spin' : ''} />
            <span>Rafraîchir</span>
          </button>
          <button
            type="button"
            className="dk-btn dk-btn-dark"
            onClick={() => window.print()}
            title="Exporter en PDF A4"
          >
            <Printer size={15} />
            <span>PDF</span>
          </button>
          <button
            type="button"
            className="dk-btn dk-btn-publish"
            onClick={handlePublishSong}
            disabled={busy !== null || !activeSong}
            title="Publier ce morceau vers le site public"
          >
            <Send size={15} />
            <span>{busy === 'publish' ? 'Publication…' : 'Publier'}</span>
          </button>
          <button
            type="button"
            className="dk-icon-btn dk-icon-btn-dark"
            onClick={() => setShowSettings(true)}
            title="Paramètres de connexion Netlify"
            aria-label="Paramètres"
          >
            <Settings size={17} />
          </button>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div className={`dk-toast dk-toast-${toast.type} no-print`} role="status">
          {toast.type === 'success' ? (
            <CheckCircle2 size={17} />
          ) : toast.type === 'error' ? (
            <AlertTriangle size={17} />
          ) : null}
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Fermer">
            <X size={15} />
          </button>
        </div>
      )}

      <div className="dk-body">
        {/* Left Sidebar: Songs */}
        <aside className="dk-sidebar no-print">
          <div className="dk-sidebar-header">
            <span>Morceaux ({workspace.songs.length})</span>
            <button type="button" className="dk-btn-sm" onClick={handleCreateSong}>
              <Plus size={14} /> Nouveau
            </button>
          </div>

          <div className="dk-song-list">
            {workspace.songs.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`dk-song-item ${activeSong?.id === s.id ? 'active' : ''}`}
                onClick={() => {
                  setSelectedSongId(s.id);
                  setActiveSectionId(s.sections[0]?.id ?? null);
                  setBlockStart(null);
                }}
              >
                <div className="dk-song-item-title">
                  <span>{s.title}</span>
                  {isDirty(s.id) && <span className="dk-dirty-dot" title="Modifications locales non publiées" />}
                </div>
                <div className="dk-song-item-meta">
                  {s.style || 'Batucada'} • {s.bpm} BPM • {s.sections.length} sect.
                </div>
              </button>
            ))}
          </div>

          <div className="dk-sidebar-footer">
            <button type="button" className="dk-link-btn" onClick={handleExportJson}>
              <Download size={14} /> Exporter JSON
            </button>
            <button
              type="button"
              className="dk-link-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} /> Importer JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleImportJson}
            />
          </div>
        </aside>

        {/* Main workspace */}
        <main className="dk-main">
          {!activeSong ? (
            <div className="dk-empty">Sélectionnez ou créez un morceau.</div>
          ) : (
            <>
              {mode === 'edit' && (
                <div className="dk-editor-chrome no-print">
                  {/* Song Metadata Bar */}
                  <div className="dk-meta-bar">
                    <label className="dk-inline-field grow">
                      <span>Titre</span>
                      <input
                        type="text"
                        value={activeSong.title}
                        onChange={(e) => handleTitleChange(e.target.value)}
                      />
                    </label>
                    <label className="dk-inline-field">
                      <span>Sous-titre</span>
                      <input
                        type="text"
                        value={activeSong.subtitle ?? ''}
                        onChange={(e) =>
                          updateSong(activeSong.id, (s) => ({ ...s, subtitle: e.target.value }))
                        }
                      />
                    </label>
                    <label className="dk-inline-field sm">
                      <span>Style</span>
                      <input
                        type="text"
                        value={activeSong.style ?? ''}
                        onChange={(e) =>
                          updateSong(activeSong.id, (s) => ({ ...s, style: e.target.value }))
                        }
                      />
                    </label>
                    <label className="dk-inline-field xs">
                      <span>BPM</span>
                      <input
                        type="number"
                        min={30}
                        max={260}
                        value={activeSong.bpm}
                        onChange={(e) =>
                          updateSong(activeSong.id, (s) => ({
                            ...s,
                            bpm: Math.max(30, Math.min(260, Number(e.target.value) || 100)),
                          }))
                        }
                      />
                    </label>
                    <label className="dk-inline-field">
                      <span>Division</span>
                      <select
                        value={activeSong.subdivision}
                        onChange={(e) =>
                          updateSong(activeSong.id, (s) => ({
                            ...s,
                            subdivision: Number(e.target.value) as Subdivision,
                          }))
                        }
                      >
                        {SUBDIVISIONS.map((sub) => (
                          <option key={sub.value} value={sub.value}>
                            {sub.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="dk-inline-field sm">
                      <span>Slug URL</span>
                      <input
                        type="text"
                        value={activeSong.id}
                        onChange={(e) => handleSlugChange(e.target.value)}
                      />
                    </label>
                    <div className="dk-song-quick-btns">
                      <button
                        type="button"
                        className="dk-icon-btn"
                        onClick={handleDuplicateSong}
                        title="Dupliquer ce morceau"
                      >
                        <Copy size={16} />
                      </button>
                      <button
                        type="button"
                        className="dk-icon-btn danger"
                        onClick={handleDeleteSong}
                        title="Supprimer ce morceau"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  {/* Notes */}
                  <div className="dk-notes-row">
                    <textarea
                      rows={2}
                      placeholder="Notes générales du morceau (ex. Départ au sifflet, 1 coup long...)"
                      value={activeSong.notes ?? ''}
                      onChange={(e) =>
                        updateSong(activeSong.id, (s) => ({ ...s, notes: e.target.value }))
                      }
                    />
                  </div>

                  {/* Paint Palette */}
                  <div className="dk-palette" role="toolbar" aria-label="Palette d’outils rythmiques">
                    <div className="dk-palette-group">
                      <span className="dk-palette-label">Frappes :</span>
                      {SYMBOL_PALETTE.filter((p) => p.category === 'symbol').map((item) => {
                        const isActive =
                          activeTool.kind === 'symbol' && activeTool.code === item.code;
                        return (
                          <button
                            key={item.code}
                            type="button"
                            className={`dk-tool-btn ${isActive ? 'active' : ''}`}
                            onClick={() => {
                              setBlockStart(null);
                              setActiveTool({ kind: 'symbol', code: item.code });
                            }}
                            title={`${item.name} — ${item.description}`}
                          >
                            <SymbolGlyph step={{ index: 0, symbol: item.code }} size="sm" />
                            <span>{item.code === 'stopped' ? '+' : item.code === 'ghost' ? 'Ghost' : item.code === 'rimshot' ? 'Rim' : item.code === 'cross' ? 'Cross' : item.code}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="dk-palette-group">
                      <span className="dk-palette-label">Superposer :</span>
                      <button
                        type="button"
                        className={`dk-tool-btn ${
                          activeTool.kind === 'modifier' && activeTool.code === 'accent' ? 'active' : ''
                        }`}
                        onClick={() => setActiveTool({ kind: 'modifier', code: 'accent' })}
                        title="Accent (>) — basculer sur une note"
                      >
                        <strong>&gt;</strong> Accent
                      </button>
                      <button
                        type="button"
                        className={`dk-tool-btn ${
                          activeTool.kind === 'modifier' && activeTool.code === 'stopped' ? 'active' : ''
                        }`}
                        onClick={() => setActiveTool({ kind: 'modifier', code: 'stopped' })}
                        title="Étouffé (+) — basculer sur une note"
                      >
                        <strong>+</strong> Étouffé
                      </button>
                      <button
                        type="button"
                        className={`dk-tool-btn ${
                          activeTool.kind === 'cue' && activeTool.code === 'whistle' ? 'active' : ''
                        }`}
                        onClick={() => setActiveTool({ kind: 'cue', code: 'whistle' })}
                        title="Signal sifflet au-dessus du temps"
                      >
                        <WhistleIcon /> Sifflet
                      </button>
                      <button
                        type="button"
                        className={`dk-tool-btn ${
                          activeTool.kind === 'block' ? 'active' : ''
                        }`}
                        onClick={() =>
                          setActiveTool({
                            kind: 'block',
                            label: newBlockLabel || 'Fill',
                            color: newBlockColor,
                          })
                        }
                        title="Zone Fill / Appel (cliquer début puis fin)"
                      >
                        Zone {newBlockLabel}
                      </button>
                      {activeTool.kind === 'block' && (
                        <span className="dk-block-config">
                          <input
                            type="text"
                            value={newBlockLabel}
                            onChange={(e) => {
                              setNewBlockLabel(e.target.value);
                              setActiveTool({
                                kind: 'block',
                                label: e.target.value,
                                color: newBlockColor,
                              });
                            }}
                            placeholder="Fill"
                          />
                          <select
                            value={newBlockColor}
                            onChange={(e) => {
                              const c = e.target.value as BlockColor;
                              setNewBlockColor(c);
                              setActiveTool({
                                kind: 'block',
                                label: newBlockLabel,
                                color: c,
                              });
                            }}
                          >
                            {Object.entries(BLOCK_COLORS).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        </span>
                      )}
                      <button
                        type="button"
                        className={`dk-tool-btn dk-tool-eraser ${
                          activeTool.kind === 'eraser' ? 'active' : ''
                        }`}
                        onClick={() => {
                          setBlockStart(null);
                          setActiveTool({ kind: 'eraser' });
                        }}
                        title="Gomme — effacer les notes"
                      >
                        <Eraser size={15} /> Effacer
                      </button>
                    </div>
                  </div>

                  {/* Active Section Inspector */}
                  {activeSection && (
                    <div className="dk-section-inspector">
                      <div className="dk-inspector-row">
                        <span className="dk-inspector-badge">Section active</span>
                        <input
                          type="text"
                          className="dk-inp-title"
                          value={activeSection.title}
                          onChange={(e) =>
                            updateSection(activeSong.id, activeSection.id, (sec) => ({
                              ...sec,
                              title: e.target.value,
                            }))
                          }
                        />
                        <label className="dk-mini-field">
                          Badge
                          <input
                            type="text"
                            className="w-xs"
                            value={activeSection.badge ?? ''}
                            onChange={(e) =>
                              updateSection(activeSong.id, activeSection.id, (sec) => ({
                                ...sec,
                                badge: e.target.value,
                              }))
                            }
                            placeholder="x2"
                          />
                        </label>
                        <label className="dk-mini-field">
                          Temps
                          <input
                            type="number"
                            className="w-xs"
                            min={1}
                            max={64}
                            value={activeSection.beats}
                            onChange={(e) =>
                              updateSection(activeSong.id, activeSection.id, (sec) => ({
                                ...sec,
                                beats: Math.max(1, Math.min(64, Number(e.target.value) || 4)),
                              }))
                            }
                          />
                        </label>
                        <label className="dk-mini-field">
                          / ligne
                          <input
                            type="number"
                            className="w-xs"
                            min={1}
                            max={8}
                            value={activeSection.rowsPerLine}
                            onChange={(e) =>
                              updateSection(activeSong.id, activeSection.id, (sec) => ({
                                ...sec,
                                rowsPerLine: Math.max(1, Math.min(8, Number(e.target.value) || 4)),
                              }))
                            }
                          />
                        </label>
                        <label className="dk-checkbox">
                          <input
                            type="checkbox"
                            checked={activeSection.showFootsteps}
                            onChange={(e) =>
                              updateSection(activeSong.id, activeSection.id, (sec) => ({
                                ...sec,
                                showFootsteps: e.target.checked,
                              }))
                            }
                          />
                          Pas G/D
                        </label>
                      </div>

                      <div className="dk-inspector-row">
                        <span className="dk-inspector-sublabel">Ajouter piste :</span>
                        <select
                          value={newInstrumentId}
                          onChange={(e) => setNewInstrumentId(e.target.value)}
                        >
                          {INSTRUMENTS.map((inst) => (
                            <option key={inst.id} value={inst.id}>
                              {inst.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="dk-btn-sm"
                          onClick={() => handleAddTrack(newInstrumentId)}
                        >
                          <Plus size={13} /> Piste
                        </button>

                        <span className="dk-sep" />

                        <span className="dk-inspector-sublabel">Ajouter section :</span>
                        <select
                          value={newSectionKind}
                          onChange={(e) => setNewSectionKind(e.target.value as SectionKind)}
                        >
                          {SECTION_KINDS.map((k) => (
                            <option key={k.value} value={k.value}>
                              {k.label}
                            </option>
                          ))}
                        </select>
                        <button type="button" className="dk-btn-sm" onClick={handleAddSection}>
                          <Plus size={13} /> Section
                        </button>

                        {activeSection.blocks && activeSection.blocks.length > 0 && (
                          <>
                            <span className="dk-sep" />
                            <span className="dk-inspector-sublabel">Zones :</span>
                            {activeSection.blocks.map((b, bi) => (
                              <button
                                key={bi}
                                type="button"
                                className="dk-zone-chip"
                                title="Cliquer pour supprimer cette zone"
                                onClick={() =>
                                  updateSection(activeSong.id, activeSection.id, (sec) => ({
                                    ...sec,
                                    blocks: (sec.blocks ?? []).filter((_, idx) => idx !== bi),
                                  }))
                                }
                              >
                                {b.label} <X size={11} />
                              </button>
                            ))}
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Live shared ScoreView */}
              <div className="dk-score-canvas">
                <ScoreView
                  song={activeSong}
                  editable={mode === 'edit'}
                  activeSectionId={mode === 'edit' ? activeSection?.id ?? null : null}
                  onSectionSelect={mode === 'edit' ? (id) => setActiveSectionId(id) : undefined}
                  onCellPointerDown={(secId, trackIdx, stepIdx, e) => {
                    e.preventDefault();
                    applyToolToCell(secId, trackIdx, stepIdx, false);
                  }}
                  onCellPointerEnter={(secId, trackIdx, stepIdx, e) => {
                    if (e.buttons === 1) {
                      applyToolToCell(secId, trackIdx, stepIdx, true);
                    }
                  }}
                  onTrackHeaderClick={(secId, trackIdx) => {
                    setActiveSectionId(secId);
                    if (window.confirm('Supprimer cette piste de la section ?')) {
                      handleDeleteTrack(trackIdx);
                    }
                  }}
                  renderSectionActions={
                    mode === 'edit'
                      ? (sec) => (
                          <div className="dk-sec-actions">
                            <button
                              type="button"
                              className="dk-icon-btn"
                              onClick={() => handleMoveSection(sec.id, -1)}
                              title="Monter la section"
                            >
                              <ArrowUp size={14} />
                            </button>
                            <button
                              type="button"
                              className="dk-icon-btn"
                              onClick={() => handleMoveSection(sec.id, 1)}
                              title="Descendre la section"
                            >
                              <ArrowDown size={14} />
                            </button>
                            <button
                              type="button"
                              className="dk-icon-btn"
                              onClick={() => handleDuplicateSection(sec)}
                              title="Dupliquer la section"
                            >
                              <Copy size={14} />
                            </button>
                            <button
                              type="button"
                              className="dk-icon-btn danger"
                              onClick={() => handleDeleteSection(sec.id)}
                              title="Supprimer la section"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )
                      : undefined
                  }
                />
              </div>
            </>
          )}
        </main>
      </div>

      {showSettings && (
        <SettingsModal
          initial={settings}
          onSave={handleSaveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
};
