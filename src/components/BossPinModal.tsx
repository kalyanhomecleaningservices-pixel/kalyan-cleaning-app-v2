import React, { useEffect, useRef, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { BUSINESS } from '../data/services';
import type { StaffAuthRole, TeamAgent } from '../types';

interface BossPinModalProps {
  open: boolean;
  agents: TeamAgent[];
  onClose: () => void;
  onUnlock: (role: Exclude<StaffAuthRole, 'none'>, agent?: TeamAgent) => void;
}

const BOSS_PIN = '8005';

export const BossPinModal: React.FC<BossPinModalProps> = ({
  open,
  agents,
  onClose,
  onUnlock,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setPin('');
      setError(null);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPin = pin.replace(/\D/g, '').slice(0, 4);

    if (cleanedPin === BOSS_PIN) {
      setError(null);
      setPin('');
      onUnlock('boss');
      onClose();
      return;
    }

    const matchedAgent = agents.find(
      (a) =>
        typeof a.loginPin === 'string' &&
        a.loginPin.replace(/\D/g, '') === cleanedPin &&
        cleanedPin.length === 4
    );

    if (matchedAgent) {
      setError(null);
      setPin('');
      onUnlock('agent', matchedAgent);
      onClose();
      return;
    }

    setError(
      `Invalid 4-digit PIN. Enter your unique personal Agent PIN (issued by ${BUSINESS.proprietor}) or the Boss PIN.`
    );
    setPin('');
    inputRef.current?.focus();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="boss-pin-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-950 text-white">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="boss-pin-title"
                className="font-display text-base font-bold text-neutral-950"
              >
                Boss &amp; Agent Login
              </h2>
              <p className="text-xs text-neutral-500">
                {BUSINESS.shortName} · Unique Personal PIN Access
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close login dialog"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="boss-pin-input"
              className="block text-xs font-semibold text-neutral-700 mb-1.5"
            >
              Enter Your Personal 4-Digit PIN
            </label>
            <input
              ref={inputRef}
              id="boss-pin-input"
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoComplete="one-time-code"
              value={pin}
              onChange={(e) => {
                setError(null);
                setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
              }}
              placeholder="••••"
              className="w-full min-h-[52px] rounded-xl border border-neutral-300 bg-white px-4 py-2 text-center font-display text-2xl font-bold tracking-[0.45em] text-neutral-950 tabular-nums focus:border-neutral-950"
            />
            <p className="mt-2 text-[11px] text-neutral-500 text-center">
              Each agent logs into their own dashboard using their unique PIN
            </p>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-900"
            >
              {error}
            </p>
          )}

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] flex-1 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pin.length !== 4}
              className="min-h-[46px] flex-1 rounded-xl bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors disabled:opacity-40"
            >
              Unlock Panel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
