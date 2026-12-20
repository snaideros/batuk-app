import React from 'react';
import { SYMBOL_PALETTE } from '../shared/constants';
import { SymbolGlyph, WhistleIcon, FootstepIcon } from './SymbolGlyph';

export const Legend: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const sampleSteps: Record<string, { index: number; symbol: string; modifiers?: string[] }> = {
    R: { index: 0, symbol: 'R' },
    L: { index: 0, symbol: 'L' },
    Z: { index: 0, symbol: 'Z' },
    ghost: { index: 0, symbol: 'ghost' },
    rimshot: { index: 0, symbol: 'rimshot' },
    cross: { index: 0, symbol: 'cross' },
    stopped: { index: 0, symbol: 'stopped' },
    S: { index: 0, symbol: 'S' },
    S1: { index: 0, symbol: 'S1' },
    S2: { index: 0, symbol: 'S2' },
    S3: { index: 0, symbol: 'S3' },
    accent: { index: 0, symbol: 'R', modifiers: ['accent'] },
  };

  return (
    <section className={`btk-legend ${compact ? 'btk-legend-compact' : ''}`} aria-label="Légende des symboles">
      <div className="btk-legend-title">Légende des symboles &amp; techniques</div>
      <div className="btk-legend-grid">
        {SYMBOL_PALETTE.map((item) => (
          <div key={item.code} className="btk-legend-item">
            <span className="btk-legend-icon">
              {item.code === 'whistle' ? (
                <WhistleIcon />
              ) : (
                <SymbolGlyph step={sampleSteps[item.code] ?? { index: 0, symbol: item.code }} size="sm" />
              )}
            </span>
            <span className="btk-legend-text">
              <strong>{item.name}</strong>
              {!compact && <span className="btk-legend-desc"> — {item.description}</span>}
            </span>
          </div>
        ))}
        <div className="btk-legend-item">
          <span className="btk-legend-icon">
            <FootstepIcon foot="left" beatNumber={1} />
          </span>
          <span className="btk-legend-text">
            <strong>Pas G / D</strong>
            {!compact && <span className="btk-legend-desc"> — Alternance pied gauche / pied droit</span>}
          </span>
        </div>
        <div className="btk-legend-item">
          <span className="btk-legend-icon">
            <span className="btk-legend-fill-chip">Fill</span>
          </span>
          <span className="btk-legend-text">
            <strong>Zone Fill / Appel</strong>
            {!compact && <span className="btk-legend-desc"> — Bloc coloré encadrant plusieurs temps</span>}
          </span>
        </div>
      </div>
    </section>
  );
};
