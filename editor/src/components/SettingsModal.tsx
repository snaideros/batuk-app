import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Link2, ShieldCheck, X } from 'lucide-react';
import type { RelaySettings } from '../lib/storage';

interface SettingsModalProps {
  initial: RelaySettings;
  onSave: (settings: RelaySettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ initial, onSave, onClose }) => {
  const [relayUrl, setRelayUrl] = useState(initial.relayUrl);
  const [teamPassword, setTeamPassword] = useState(initial.teamPassword);
  const [showPwd, setShowPwd] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      relayUrl: relayUrl.trim().replace(/\/+$/, ''),
      teamPassword: teamPassword.trim(),
    });
  };

  return (
    <div className="dk-modal-backdrop" role="dialog" aria-modal="true" aria-label="Paramètres de connexion">
      <div className="dk-modal">
        <header className="dk-modal-header">
          <div>
            <h2>Paramètres du relais</h2>
            <p>Publiez sans installer Git ni créer de compte GitHub.</p>
          </div>
          <button type="button" className="dk-icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="dk-modal-body">
          <label className="dk-field">
            <span className="dk-field-label">
              <Link2 size={14} /> URL du site / relais Netlify
            </span>
            <input
              type="url"
              placeholder="https://batuk-partitions.netlify.app"
              value={relayUrl}
              onChange={(e) => setRelayUrl(e.target.value)}
            />
            <small>L’application appellera automatiquement <code>/api/publish</code> et <code>/data/catalog.json</code>.</small>
          </label>

          <label className="dk-field">
            <span className="dk-field-label">
              <KeyRound size={14} /> Code d’accès équipe
            </span>
            <div className="dk-pwd-wrap">
              <input
                type={showPwd ? 'text' : 'password'}
                placeholder="Code partagé des arrangeurs"
                value={teamPassword}
                onChange={(e) => setTeamPassword(e.target.value)}
              />
              <button
                type="button"
                className="dk-icon-btn"
                onClick={() => setShowPwd((s) => !s)}
                aria-label={showPwd ? 'Masquer' : 'Afficher'}
              >
                {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <small>Stocké localement sur votre ordinateur. Aucun jeton GitHub n’est présent dans l’application.</small>
          </label>

          <div className="dk-info-box">
            <ShieldCheck size={17} />
            <span>
              Votre travail est sauvegardé automatiquement en local (hors-ligne). Cliquez sur « Publier » lorsque vous êtes prêt à mettre à jour le site public.
            </span>
          </div>

          <div className="dk-modal-actions">
            <button type="button" className="dk-btn dk-btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="dk-btn dk-btn-primary">
              Enregistrer
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
