import React from 'react';
import type { Step } from '../shared/types';

export const WhistleIcon: React.FC<{ className?: string; title?: string }> = ({
  className = '',
  title = 'Signal sifflet',
}) => (
  <svg
    viewBox="0 0 28 18"
    className={className}
    width="20"
    height="13"
    role="img"
    aria-label={title}
  >
    <title>{title}</title>
    <path
      d="M2 8.5C2 5.2 4.7 2.5 8 2.5h15.5a1.5 1.5 0 0 1 1.5 1.5v2a1.5 1.5 0 0 1-1.5 1.5h-9.4a6.2 6.2 0 1 1-12.1 1Z"
      fill="#0f172a"
    />
    <circle cx="8" cy="9.5" r="2.1" fill="#ffffff" />
    <path d="M18.5 1.5l2.2 1.2" stroke="#0f172a" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M22.5 0.7l1.8 1.4" stroke="#d97706" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

export const FootstepIcon: React.FC<{ foot: 'left' | 'right'; beatNumber: number }> = ({
  foot,
  beatNumber,
}) => {
  const isLeft = foot === 'left';
  return (
    <span
      className={`btk-footstep ${isLeft ? 'btk-foot-left' : 'btk-foot-right'}`}
      title={`Temps ${beatNumber} — Pied ${isLeft ? 'gauche' : 'droit'}`}
      aria-label={`Pied ${isLeft ? 'gauche' : 'droit'}`}
    >
      <svg
        viewBox="0 0 24 30"
        width="15"
        height="19"
        style={{ transform: isLeft ? undefined : 'scaleX(-1)' }}
      >
        <path
          d="M11.2 2.2c3.5-.3 6.2 2.8 6 7.4-.2 3.1-1.5 5.8-2.4 7.8-.7 1.5-2.6 2-4.6 1.6-2-.4-3.7-2.2-3.9-4.7-.4-4.7-.3-11.6 4.9-12.1Z"
          fill={isLeft ? '#2563eb' : '#dc2626'}
        />
        <ellipse
          cx="11.2"
          cy="24.2"
          rx="4.3"
          ry="4.2"
          fill={isLeft ? '#2563eb' : '#dc2626'}
          opacity="0.9"
        />
      </svg>
      <span className="btk-foot-label">{isLeft ? 'G' : 'D'}</span>
    </span>
  );
};

interface SymbolGlyphProps {
  step: Step;
  size?: 'sm' | 'md';
}

export const SymbolGlyph: React.FC<SymbolGlyphProps> = ({ step, size = 'md' }) => {
  const modifiers = step.modifiers ?? [];
  const hasAccent = modifiers.includes('accent');
  const hasStopped = modifiers.includes('stopped') && step.symbol !== 'stopped';
  const hasGhost = modifiers.includes('ghost') && step.symbol !== 'ghost';
  const superSurdo = modifiers.find((m) => m === 's1' || m === 's2' || m === 's3');

  const dim = size === 'sm' ? 22 : 28;
  const symbol = step.symbol;

  const renderCore = () => {
    switch (symbol) {
      case 'R':
        return (
          <svg viewBox="0 0 32 32" width={dim} height={dim} aria-label="Main droite (R)">
            <circle
              cx="16"
              cy="16"
              r={hasGhost ? 7.5 : 11.5}
              fill={hasGhost ? '#ffffff' : '#dc2626'}
              stroke="#dc2626"
              strokeWidth={hasGhost ? 2 : 1.5}
            />
            <text
              x="16"
              y="20.5"
              textAnchor="middle"
              fontSize={hasGhost ? 10 : 13.5}
              fontWeight="800"
              fill={hasGhost ? '#dc2626' : '#ffffff'}
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              R
            </text>
          </svg>
        );

      case 'L':
        return (
          <svg viewBox="0 0 32 32" width={dim} height={dim} aria-label="Main gauche (L)">
            <circle
              cx="16"
              cy="16"
              r={hasGhost ? 7.5 : 11.5}
              fill={hasGhost ? '#ffffff' : '#2563eb'}
              stroke="#2563eb"
              strokeWidth={hasGhost ? 2 : 1.5}
            />
            <text
              x="16"
              y="20.5"
              textAnchor="middle"
              fontSize={hasGhost ? 10 : 13.5}
              fontWeight="800"
              fill={hasGhost ? '#2563eb' : '#ffffff'}
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              L
            </text>
          </svg>
        );

      case 'Z':
        return (
          <svg viewBox="0 0 32 32" width={dim} height={dim} aria-label="Buzz (Z)">
            <rect
              x="3.5"
              y="4.5"
              width="25"
              height="23"
              rx="6"
              fill="#fef3c7"
              stroke="#d97706"
              strokeWidth="2"
            />
            <text
              x="16"
              y="21"
              textAnchor="middle"
              fontSize="14.5"
              fontWeight="900"
              fill="#92400e"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              Z
            </text>
          </svg>
        );

      case 'ghost':
        return (
          <svg viewBox="0 0 32 32" width={dim} height={dim} aria-label="Ghost note">
            <circle
              cx="16"
              cy="16"
              r="6.2"
              fill="#f1f5f9"
              stroke="#64748b"
              strokeWidth="2"
              strokeDasharray="3 2"
            />
          </svg>
        );

      case 'rimshot':
        return (
          <svg viewBox="0 0 32 32" width={dim} height={dim} aria-label="Rimshot">
            <circle cx="16" cy="16" r="10.5" fill="#fee2e2" stroke="#b91c1c" strokeWidth="2.4" />
            <line x1="6.5" y1="25.5" x2="25.5" y2="6.5" stroke="#991b1b" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="16" cy="16" r="2.2" fill="#991b1b" />
          </svg>
        );

      case 'cross':
        return (
          <svg viewBox="0 0 32 32" width={dim} height={dim} aria-label="Cross-stick">
            <line x1="7.5" y1="7.5" x2="24.5" y2="24.5" stroke="#dc2626" strokeWidth="3.8" strokeLinecap="round" />
            <line x1="24.5" y1="7.5" x2="7.5" y2="24.5" stroke="#dc2626" strokeWidth="3.8" strokeLinecap="round" />
          </svg>
        );

      case 'stopped':
        return (
          <svg viewBox="0 0 32 32" width={dim} height={dim} aria-label="Son étouffé (+)">
            <circle cx="16" cy="16" r="10" fill="#f4f4f5" stroke="#18181b" strokeWidth="1.6" />
            <line x1="16" y1="9.5" x2="16" y2="22.5" stroke="#18181b" strokeWidth="3" strokeLinecap="round" />
            <line x1="9.5" y1="16" x2="22.5" y2="16" stroke="#18181b" strokeWidth="3" strokeLinecap="round" />
          </svg>
        );

      case 'S':
      case 'S1':
      case 'S2':
      case 'S3': {
        const bg =
          symbol === 'S1'
            ? '#0f766e'
            : symbol === 'S2'
              ? '#0369a1'
              : symbol === 'S3'
                ? '#4338ca'
                : '#115e59';
        return (
          <svg viewBox="0 0 32 32" width={dim} height={dim} aria-label={`Surdo ${symbol}`}>
            <rect x="2.5" y="4" width="27" height="24" rx="7" fill={bg} />
            <text
              x="16"
              y="20.5"
              textAnchor="middle"
              fontSize={symbol.length > 1 ? 12.5 : 14}
              fontWeight="800"
              fill="#ffffff"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              {symbol}
            </text>
          </svg>
        );
      }

      default:
        return (
          <svg viewBox="0 0 32 32" width={dim} height={dim} aria-label={symbol}>
            <circle cx="16" cy="16" r="11" fill="#e2e8f0" stroke="#334155" strokeWidth="1.8" />
            <text
              x="16"
              y="20.5"
              textAnchor="middle"
              fontSize="11.5"
              fontWeight="800"
              fill="#0f172a"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              {symbol.slice(0, 3)}
            </text>
          </svg>
        );
    }
  };

  return (
    <span className="btk-glyph-wrap">
      {hasAccent && (
        <span className="btk-accent-mark" aria-label="Accent">
          &gt;
        </span>
      )}
      {hasStopped && (
        <span className="btk-stopped-badge" aria-label="Étouffé">
          +
        </span>
      )}
      {renderCore()}
      {superSurdo && (
        <span className={`btk-super-badge btk-super-${superSurdo}`}>
          {superSurdo.toUpperCase()}
        </span>
      )}
      {step.label && <span className="btk-step-label">{step.label}</span>}
    </span>
  );
};
