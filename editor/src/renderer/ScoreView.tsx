import React from 'react';
import { BLOCK_COLORS, getInstrumentDef } from '../shared/constants';
import { getCountLabel, getFootForBeat } from '../shared/counting';
import type { Section, Song, Step, Subdivision, Track } from '../shared/types';
import { FootstepIcon, SymbolGlyph, WhistleIcon } from './SymbolGlyph';
import { Legend } from './Legend';

export interface ScoreViewProps {
  song: Song;
  /** Filtre facultatif : n'afficher que cet instrument (id) */
  instrumentFilter?: string | null;
  /** Mode interactif (éditeur bureau) */
  editable?: boolean;
  onCellPointerDown?: (sectionId: string, trackIndex: number, stepIndex: number, e: React.PointerEvent) => void;
  onCellPointerEnter?: (sectionId: string, trackIndex: number, stepIndex: number, e: React.PointerEvent) => void;
  onTrackHeaderClick?: (sectionId: string, trackIndex: number) => void;
  showHeader?: boolean;
  showLegend?: boolean;
  compactLegend?: boolean;
  activeSectionId?: string | null;
  onSectionSelect?: (sectionId: string) => void;
  /** Affichage dédié au bloc de contrôle d'une section dans l'éditeur */
  renderSectionActions?: (section: Section) => React.ReactNode;
}

export const ScoreView: React.FC<ScoreViewProps> = ({
  song,
  instrumentFilter = null,
  editable = false,
  onCellPointerDown,
  onCellPointerEnter,
  onTrackHeaderClick,
  showHeader = true,
  showLegend = true,
  compactLegend = false,
  activeSectionId = null,
  onSectionSelect,
  renderSectionActions,
}) => {
  const filteredSections = song.sections;

  return (
    <article className="btk-score" aria-label={`Partition : ${song.title}`}>
      {showHeader && (
        <header className="btk-score-header">
          <div className="btk-score-title-block">
            <h1 className="btk-score-title">{song.title}</h1>
            <div className="btk-score-subtitle-row">
              {song.subtitle && <span className="btk-score-subtitle">{song.subtitle}</span>}
              {song.style && <span className="btk-chip btk-chip-style">{song.style}</span>}
            </div>
          </div>
          <div className="btk-score-meta">
            <div className="btk-meta-box">
              <span className="btk-meta-label">Tempo</span>
              <span className="btk-meta-value">♩ = {song.bpm}</span>
            </div>
            <div className="btk-meta-box">
              <span className="btk-meta-label">Division</span>
              <span className="btk-meta-value">{song.subdivision} / temps</span>
            </div>
            {instrumentFilter && (
              <div className="btk-meta-box btk-meta-filter">
                <span className="btk-meta-label">Pupitre</span>
                <span className="btk-meta-value">{getInstrumentDef(instrumentFilter).shortLabel}</span>
              </div>
            )}
          </div>
          {song.notes && <p className="btk-score-notes">💡 {song.notes}</p>}
        </header>
      )}

      <div className="btk-sections">
        {filteredSections.map((section) => {
          const visibleTracks = instrumentFilter
            ? section.tracks
                .map((track, originalIndex) => ({ track, originalIndex }))
                .filter(({ track }) => track.instrument === instrumentFilter)
            : section.tracks.map((track, originalIndex) => ({ track, originalIndex }));

          if (instrumentFilter && visibleTracks.length === 0) {
            return (
              <section
                key={section.id}
                className="btk-section btk-section-muted"
                aria-label={section.title}
              >
                <div className="btk-section-header">
                  <div className="btk-section-title-group">
                    {section.badge && <span className="btk-section-badge">{section.badge}</span>}
                    <h2 className="btk-section-title">{section.title}</h2>
                  </div>
                  <span className="btk-section-rest">Silence ({getInstrumentDef(instrumentFilter).shortLabel})</span>
                </div>
              </section>
            );
          }

          return (
            <SectionBlock
              key={section.id}
              section={section}
              subdivision={song.subdivision}
              tracks={visibleTracks}
              editable={editable}
              isActive={activeSectionId === section.id}
              onSelect={onSectionSelect ? () => onSectionSelect(section.id) : undefined}
              onCellPointerDown={onCellPointerDown}
              onCellPointerEnter={onCellPointerEnter}
              onTrackHeaderClick={onTrackHeaderClick}
              actions={renderSectionActions?.(section)}
            />
          );
        })}
      </div>

      {showLegend && <Legend compact={compactLegend} />}

      <footer className="btk-print-footer">
        <span>Batuk App — {song.title} ({song.bpm} BPM)</span>
        <span>Partition rythmique de déambulation</span>
      </footer>
    </article>
  );
};

interface SectionBlockProps {
  section: Section;
  subdivision: Subdivision;
  tracks: { track: Track; originalIndex: number }[];
  editable: boolean;
  isActive: boolean;
  onSelect?: () => void;
  onCellPointerDown?: ScoreViewProps['onCellPointerDown'];
  onCellPointerEnter?: ScoreViewProps['onCellPointerEnter'];
  onTrackHeaderClick?: ScoreViewProps['onTrackHeaderClick'];
  actions?: React.ReactNode;
}

const SectionBlock: React.FC<SectionBlockProps> = ({
  section,
  subdivision,
  tracks,
  editable,
  isActive,
  onSelect,
  onCellPointerDown,
  onCellPointerEnter,
  onTrackHeaderClick,
  actions,
}) => {
  const beatsPerLine = Math.max(1, section.rowsPerLine || 4);
  const totalLines = Math.ceil(section.beats / beatsPerLine);

  // Build whistle cue map across all tracks of this section
  const whistleSteps = new Set<number>();
  for (const { track } of tracks) {
    for (const step of track.steps) {
      if (step.cue === 'whistle') whistleSteps.add(step.index);
    }
  }

  return (
    <section
      className={`btk-section ${isActive ? 'btk-section-active' : ''}`}
      onClick={onSelect}
      aria-label={section.title}
    >
      <div className="btk-section-header">
        <div className="btk-section-title-group">
          {section.badge && <span className="btk-section-badge">{section.badge}</span>}
          <h2 className="btk-section-title">{section.title}</h2>
          <span className="btk-section-beats">
            {section.beats} {section.beats > 1 ? 'temps' : 'temps'}
          </span>
        </div>
        {actions && (
          <div className="btk-section-actions no-print" onClick={(e) => e.stopPropagation()}>
            {actions}
          </div>
        )}
      </div>

      {section.notes && <p className="btk-section-notes">{section.notes}</p>}

      <div className="btk-section-lines">
        {Array.from({ length: totalLines }).map((_, lineIdx) => {
          const lineBeatStart = lineIdx * beatsPerLine;
          const lineBeatCount = Math.min(beatsPerLine, section.beats - lineBeatStart);
          const lineStepStart = lineBeatStart * subdivision;
          const lineStepEnd = (lineBeatStart + lineBeatCount) * subdivision;
          const lineStepCount = lineStepEnd - lineStepStart;

          const lineBlocks = (section.blocks ?? []).filter(
            (b) => b.end > lineStepStart && b.start < lineStepEnd
          );

          const hasWhistleInLine = Array.from({ length: lineStepCount }).some((_, i) =>
            whistleSteps.has(lineStepStart + i)
          );

          return (
            <div key={lineIdx} className="btk-line-scroll">
              <div
                className="btk-line-grid"
                style={
                  {
                    '--btk-steps': lineStepCount,
                    '--btk-sub': subdivision,
                  } as React.CSSProperties
                }
              >
                {/* Row: Highlight blocks (Fill / Appel / Stop...) */}
                {lineBlocks.length > 0 && (
                  <div className="btk-blocks-row">
                    <div className="btk-track-label-spacer" />
                    <div className="btk-blocks-track">
                      {lineBlocks.map((block, bi) => {
                        const clampedStart = Math.max(block.start, lineStepStart) - lineStepStart;
                        const clampedEnd = Math.min(block.end, lineStepEnd) - lineStepStart;
                        const color = BLOCK_COLORS[block.color] ?? BLOCK_COLORS.amber;
                        return (
                          <div
                            key={`${block.start}-${block.end}-${bi}`}
                            className="btk-block-pill"
                            style={{
                              gridColumn: `${clampedStart + 1} / ${clampedEnd + 1}`,
                              backgroundColor: color.bg,
                              borderColor: color.border,
                            }}
                          >
                            <span
                              className="btk-block-tag"
                              style={{ backgroundColor: color.badgeBg, color: color.badgeText }}
                            >
                              {block.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Row: Whistle cues */}
                {hasWhistleInLine && (
                  <div className="btk-whistle-row">
                    <div className="btk-track-label-spacer btk-cue-label">Sifflet</div>
                    <div className="btk-steps-strip">
                      {Array.from({ length: lineStepCount }).map((_, offset) => {
                        const absStep = lineStepStart + offset;
                        return (
                          <div key={absStep} className="btk-whistle-cell">
                            {whistleSteps.has(absStep) && <WhistleIcon />}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Row: Counting header */}
                <div className="btk-count-row">
                  <div className="btk-track-label-spacer btk-count-corner">
                    Mes. {Math.floor(lineBeatStart / 4) + 1}
                  </div>
                  <div className="btk-steps-strip">
                    {Array.from({ length: lineStepCount }).map((_, offset) => {
                      const absStep = lineStepStart + offset;
                      const beatIndex = Math.floor(absStep / subdivision);
                      const subIndex = absStep % subdivision;
                      const isBeatStart = subIndex === 0;
                      const label = getCountLabel(beatIndex + 1, subIndex, subdivision);
                      return (
                        <div
                          key={absStep}
                          className={`btk-count-cell ${isBeatStart ? 'btk-beat-start btk-beat-num' : 'btk-sub-label'} ${
                            beatIndex % 2 === 1 ? 'btk-beat-alt' : ''
                          }`}
                        >
                          {label}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Instrument tracks */}
                {tracks.map(({ track, originalIndex }) => {
                  const def = getInstrumentDef(track.instrument);
                  const stepMap = new Map<number, Step>();
                  for (const st of track.steps) {
                    stepMap.set(st.index, st);
                  }

                  return (
                    <div key={`${track.instrument}-${originalIndex}`} className="btk-track-row">
                      <div
                        className={`btk-track-label ${editable ? 'btk-track-label-editable' : ''}`}
                        style={{ '--btk-inst-color': def.accentColor } as React.CSSProperties}
                        onClick={
                          editable && onTrackHeaderClick
                            ? () => onTrackHeaderClick(section.id, originalIndex)
                            : undefined
                        }
                        title={track.label}
                      >
                        <span className="btk-inst-dot" />
                        <span className="btk-inst-text">{track.label}</span>
                      </div>

                      <div className="btk-steps-strip">
                        {Array.from({ length: lineStepCount }).map((_, offset) => {
                          const absStep = lineStepStart + offset;
                          const beatIndex = Math.floor(absStep / subdivision);
                          const isBeatStart = absStep % subdivision === 0;
                          const step = stepMap.get(absStep);

                          const matchingBlock = lineBlocks.find(
                            (b) => absStep >= b.start && absStep < b.end
                          );
                          const blockTint = matchingBlock
                            ? (BLOCK_COLORS[matchingBlock.color] ?? BLOCK_COLORS.amber).bg
                            : undefined;

                          return (
                            <div
                              key={absStep}
                              role={editable ? 'button' : undefined}
                              tabIndex={editable ? 0 : undefined}
                              className={`btk-step-cell ${isBeatStart ? 'btk-beat-start' : ''} ${
                                beatIndex % 2 === 1 ? 'btk-beat-alt' : ''
                              } ${editable ? 'btk-step-editable' : ''}`}
                              style={blockTint ? { backgroundColor: blockTint } : undefined}
                              onPointerDown={
                                editable && onCellPointerDown
                                  ? (e) => onCellPointerDown(section.id, originalIndex, absStep, e)
                                  : undefined
                              }
                              onPointerEnter={
                                editable && onCellPointerEnter
                                  ? (e) => onCellPointerEnter(section.id, originalIndex, absStep, e)
                                  : undefined
                              }
                            >
                              {step ? (
                                <SymbolGlyph step={step} />
                              ) : (
                                <span className="btk-empty-dot" aria-hidden="true" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {/* Row: Footsteps */}
                {section.showFootsteps && (
                  <div className="btk-foot-row">
                    <div className="btk-track-label-spacer btk-foot-title">Pas</div>
                    <div className="btk-beats-strip" style={{ '--btk-beats': lineBeatCount } as React.CSSProperties}>
                      {Array.from({ length: lineBeatCount }).map((_, bi) => {
                        const absBeat = lineBeatStart + bi;
                        return (
                          <div
                            key={absBeat}
                            className={`btk-foot-cell ${absBeat % 2 === 1 ? 'btk-beat-alt' : ''}`}
                          >
                            <FootstepIcon foot={getFootForBeat(absBeat)} beatNumber={absBeat + 1} />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
