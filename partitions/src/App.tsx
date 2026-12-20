import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Drum,
  Filter,
  Printer,
  Search,
  Share2,
  X,
} from 'lucide-react';
import type { Catalog, CatalogSongEntry, Song } from './shared/types';
import { getInstrumentDef } from './shared/constants';
import { ScoreView } from './renderer/ScoreView';

function readUrlParams(): { songId: string | null; instrument: string | null } {
  const params = new URLSearchParams(window.location.search);
  return {
    songId: params.get('song'),
    instrument: params.get('instrument'),
  };
}

function updateUrlParams(songId: string | null, instrument: string | null, replace = false) {
  const url = new URL(window.location.href);
  if (songId) {
    url.searchParams.set('song', songId);
  } else {
    url.searchParams.delete('song');
  }
  if (instrument) {
    url.searchParams.set('instrument', instrument);
  } else {
    url.searchParams.delete('instrument');
  }
  if (replace) {
    window.history.replaceState({}, '', url.toString());
  } else {
    window.history.pushState({}, '', url.toString());
  }
}

export const App: React.FC = () => {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const initial = readUrlParams();
  const [selectedSongId, setSelectedSongId] = useState<string | null>(initial.songId);
  const [instrumentFilter, setInstrumentFilter] = useState<string | null>(initial.instrument);
  const [searchQuery, setSearchQuery] = useState('');
  const [listInstrumentFilter, setListInstrumentFilter] = useState<string | null>(null);

  const [song, setSong] = useState<Song | null>(null);
  const [songLoading, setSongLoading] = useState(false);
  const [songError, setSongError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Load catalog on mount
  useEffect(() => {
    let active = true;
    fetch('/data/catalog.json', { cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<Catalog>;
      })
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch((err) => {
        if (active) setCatalogError(`Impossible de charger le catalogue (${err.message}).`);
      });
    return () => {
      active = false;
    };
  }, []);

  // Browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const { songId, instrument } = readUrlParams();
      setSelectedSongId(songId);
      setInstrumentFilter(instrument);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Load selected song JSON
  useEffect(() => {
    if (!selectedSongId) {
      setSong(null);
      setSongError(null);
      return;
    }
    const entry = catalog?.songs.find((s) => s.id === selectedSongId);
    const file = entry?.file ?? `songs/${selectedSongId}.json`;

    let active = true;
    setSongLoading(true);
    setSongError(null);

    fetch(`/data/${file}`, { cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) throw new Error(`Partition introuvable (HTTP ${res.status})`);
        return res.json() as Promise<Song>;
      })
      .then((data) => {
        if (active) {
          setSong(data);
          document.title = `${data.title} — Batuk Partitions`;
        }
      })
      .catch((err) => {
        if (active) setSongError(err.message);
      })
      .finally(() => {
        if (active) setSongLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedSongId, catalog]);

  useEffect(() => {
    if (!selectedSongId) {
      document.title = 'Batuk Partitions — Répertoire Batucada';
    }
  }, [selectedSongId]);

  const allCatalogInstruments = useMemo(() => {
    if (!catalog) return [];
    const set = new Set<string>();
    for (const s of catalog.songs) {
      for (const inst of s.instruments) set.add(inst);
    }
    return Array.from(set);
  }, [catalog]);

  const filteredCatalog = useMemo(() => {
    if (!catalog) return [];
    const q = searchQuery.trim().toLowerCase();
    return catalog.songs.filter((entry) => {
      const matchesQuery =
        !q ||
        entry.title.toLowerCase().includes(q) ||
        (entry.style ?? '').toLowerCase().includes(q) ||
        (entry.subtitle ?? '').toLowerCase().includes(q);
      const matchesInst = !listInstrumentFilter || entry.instruments.includes(listInstrumentFilter);
      return matchesQuery && matchesInst;
    });
  }, [catalog, searchQuery, listInstrumentFilter]);

  const songInstruments = useMemo(() => {
    if (!song) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const sec of song.sections) {
      for (const tr of sec.tracks) {
        if (!seen.has(tr.instrument)) {
          seen.add(tr.instrument);
          list.push(tr.instrument);
        }
      }
    }
    return list;
  }, [song]);

  const handleOpenSong = (entry: CatalogSongEntry) => {
    const inst = listInstrumentFilter && entry.instruments.includes(listInstrumentFilter)
      ? listInstrumentFilter
      : null;
    setSelectedSongId(entry.id);
    setInstrumentFilter(inst);
    updateUrlParams(entry.id, inst);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToList = () => {
    setSelectedSongId(null);
    setInstrumentFilter(null);
    updateUrlParams(null, null);
  };

  const handleSelectInstrument = (inst: string | null) => {
    setInstrumentFilter(inst);
    updateUrlParams(selectedSongId, inst, true);
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    const label = song
      ? `${song.title}${instrumentFilter ? ` (${getInstrumentDef(instrumentFilter).shortLabel})` : ''}`
      : 'Batuk Partitions';

    if (navigator.share) {
      try {
        await navigator.share({ title: label, url: shareUrl });
        return;
      } catch {
        // Fallback clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('Copier ce lien de partage :', shareUrl);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="app-shell">
      <header className="topbar no-print">
        <div className="topbar-inner">
          <button type="button" className="brand" onClick={handleBackToList}>
            <span className="brand-mark" aria-hidden="true">
              <Drum size={20} strokeWidth={2.4} />
            </span>
            <span className="brand-text">
              <span className="brand-name">Batuk Partitions</span>
              <span className="brand-sub">Lecture seule • Déambulation</span>
            </span>
          </button>

          {selectedSongId && song && (
            <div className="topbar-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={handleShare}
                title="Copier le lien direct (WhatsApp)"
              >
                {copied ? <Check size={17} /> : <Share2 size={17} />}
                <span className="btn-label">{copied ? 'Lien copié !' : 'Partager'}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handlePrint}
                title="Exporter en PDF A4 ou imprimer"
              >
                <Printer size={17} />
                <span className="btn-label">PDF / Imprimer</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="main-content">
        {!selectedSongId ? (
          <section className="catalog-view" aria-label="Répertoire des morceaux">
            <div className="catalog-hero">
              <h1>Répertoire</h1>
              <p>
                Consultez les grilles rythmiques de la batucada sur téléphone, filtrez par pupitre et exportez en PDF A4.
              </p>
            </div>

            <div className="catalog-controls">
              <label className="search-box">
                <Search size={18} className="search-icon" aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Rechercher un morceau ou un style…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="search-clear"
                    onClick={() => setSearchQuery('')}
                    aria-label="Effacer la recherche"
                  >
                    <X size={16} />
                  </button>
                )}
              </label>

              {allCatalogInstruments.length > 0 && (
                <div className="filter-pills" role="group" aria-label="Filtrer par instrument">
                  <span className="filter-prefix">
                    <Filter size={14} /> Pupitre :
                  </span>
                  <button
                    type="button"
                    className={`pill ${listInstrumentFilter === null ? 'pill-active' : ''}`}
                    onClick={() => setListInstrumentFilter(null)}
                  >
                    Tous
                  </button>
                  {allCatalogInstruments.map((inst) => {
                    const def = getInstrumentDef(inst);
                    return (
                      <button
                        key={inst}
                        type="button"
                        className={`pill ${listInstrumentFilter === inst ? 'pill-active' : ''}`}
                        onClick={() =>
                          setListInstrumentFilter(listInstrumentFilter === inst ? null : inst)
                        }
                      >
                        <span
                          className="pill-dot"
                          style={{ backgroundColor: def.accentColor }}
                        />
                        {def.shortLabel}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {catalogError && <div className="alert alert-error">{catalogError}</div>}

            {!catalog && !catalogError && (
              <div className="loading-state">Chargement du répertoire…</div>
            )}

            {catalog && filteredCatalog.length === 0 && (
              <div className="empty-state">
                Aucun morceau ne correspond à votre recherche.
              </div>
            )}

            <div className="song-grid">
              {filteredCatalog.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className="song-card"
                  onClick={() => handleOpenSong(entry)}
                >
                  <div className="song-card-top">
                    {entry.style && <span className="song-style-tag">{entry.style}</span>}
                    <span className="song-bpm-tag">♩ = {entry.bpm}</span>
                  </div>
                  <h2 className="song-card-title">{entry.title}</h2>
                  {entry.subtitle && <p className="song-card-sub">{entry.subtitle}</p>}
                  <div className="song-card-instruments">
                    {entry.instruments.map((inst) => {
                      const def = getInstrumentDef(inst);
                      return (
                        <span key={inst} className="inst-chip">
                          <span
                            className="inst-chip-dot"
                            style={{ backgroundColor: def.accentColor }}
                          />
                          {def.shortLabel}
                        </span>
                      );
                    })}
                  </div>
                  <div className="song-card-footer">
                    <span>Ouvrir la partition →</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ) : (
          <section className="song-view">
            <div className="song-nav-bar no-print">
              <button type="button" className="btn-back" onClick={handleBackToList}>
                <ArrowLeft size={17} />
                <span>Répertoire</span>
              </button>

              {song && songInstruments.length > 0 && (
                <div className="filter-pills" role="group" aria-label="Filtrer par instrument">
                  <button
                    type="button"
                    className={`pill ${instrumentFilter === null ? 'pill-active' : ''}`}
                    onClick={() => handleSelectInstrument(null)}
                  >
                    Tous les pupitres
                  </button>
                  {songInstruments.map((inst) => {
                    const def = getInstrumentDef(inst);
                    return (
                      <button
                        key={inst}
                        type="button"
                        className={`pill ${instrumentFilter === inst ? 'pill-active' : ''}`}
                        onClick={() =>
                          handleSelectInstrument(instrumentFilter === inst ? null : inst)
                        }
                      >
                        <span
                          className="pill-dot"
                          style={{ backgroundColor: def.accentColor }}
                        />
                        {def.shortLabel}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {songLoading && <div className="loading-state">Chargement de la partition…</div>}
            {songError && <div className="alert alert-error">{songError}</div>}
            {song && !songLoading && (
              <ScoreView song={song} instrumentFilter={instrumentFilter} />
            )}
          </section>
        )}
      </main>

      <footer className="site-footer no-print">
        <div className="site-footer-inner">
          <span>Batuk Partitions — Répertoire public en lecture seule</span>
          {catalog?.updatedAt && (
            <span>
              Mis à jour le{' '}
              {new Date(catalog.updatedAt).toLocaleDateString('fr-FR', {
                day: '2-digit',
                month: 'long',
                year: 'numeric',
              })}
            </span>
          )}
        </div>
      </footer>
    </div>
  );
};
