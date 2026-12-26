import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  KeyRound,
  LockOpen,
  MessageCircle,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { BUSINESS } from '../data/services';
import type { TeamAgent } from '../types';
import { generateUniqueAgentPin, normalizeIndianPhone } from '../utils/helpers';

interface TeamRosterCardProps {
  agents: TeamAgent[];
  onSaveAgents: (agents: TeamAgent[]) => void;
  onUnlockAgent: (agentId: string) => void;
}

export const TeamRosterCard: React.FC<TeamRosterCardProps> = ({
  agents,
  onSaveAgents,
  onUnlockAgent,
}) => {
  const lockedCount = agents.filter(
    (a) => Math.max(0, Math.round(Number(a.pendingCommissionDue || 0))) > 0
  ).length;
  const totalDue = agents.reduce(
    (sum, a) => sum + Math.max(0, Math.round(Number(a.pendingCommissionDue || 0))),
    0
  );

  const [open, setOpen] = useState(lockedCount > 0 || agents.length === 0);
  const [draft, setDraft] = useState<TeamAgent[]>(agents);
  const [savedNotice, setSavedNotice] = useState(false);

  // Add New Agent form state
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newSpecialty, setNewSpecialty] = useState('');
  const [newCommission, setNewCommission] = useState('20');
  const [newPin, setNewPin] = useState(() =>
    generateUniqueAgentPin(agents.map((a) => a.loginPin))
  );
  const [addError, setAddError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setDraft(agents);
      return;
    }
    setDraft((prev) => {
      const merged = agents.map((live) => {
        const existing = prev.find((p) => p.id === live.id);
        return existing
          ? {
              ...existing,
              pendingCommissionDue: live.pendingCommissionDue,
              defaultCommissionPercent:
                live.defaultCommissionPercent ?? existing.defaultCommissionPercent,
              loginPin: live.loginPin || existing.loginPin,
              unlockedAt: live.unlockedAt,
            }
          : live;
      });
      return merged;
    });
  }, [agents, open]);

  useEffect(() => {
    if (lockedCount > 0) setOpen(true);
  }, [lockedCount]);

  const handleToggle = () => {
    if (!open) {
      setDraft(agents);
      setNewPin(generateUniqueAgentPin(agents.map((a) => a.loginPin)));
    }
    setOpen((v) => !v);
    setSavedNotice(false);
    setAddError(null);
  };

  const handleChange = (
    id: string,
    field: 'name' | 'phone' | 'loginPin',
    value: string
  ) => {
    setDraft((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a;
        if (field === 'phone') {
          return { ...a, phone: value.replace(/[^\d+ ]/g, '') };
        }
        if (field === 'loginPin') {
          return { ...a, loginPin: value.replace(/\D/g, '').slice(0, 4) };
        }
        return { ...a, name: value };
      })
    );
    setSavedNotice(false);
  };

  const handleRegeneratePin = (id: string) => {
    setDraft((prev) => {
      const others = prev.filter((a) => a.id !== id).map((a) => a.loginPin);
      const nextPin = generateUniqueAgentPin(others);
      return prev.map((a) => (a.id === id ? { ...a, loginPin: nextPin } : a));
    });
    setSavedNotice(false);
  };

  const handleRemoveAgent = (id: string) => {
    const next = draft.filter((a) => a.id !== id);
    setDraft(next);
    onSaveAgents(next);
  };

  const handleAddAgent = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);

    const trimmedName = newName.trim();
    const cleanPhone = normalizeIndianPhone(newPhone);
    const comm = Math.max(0, Math.min(100, Number(newCommission) || 20));
    const pinCandidate = newPin.replace(/\D/g, '');

    if (trimmedName.length < 2) {
      setAddError('Please enter the agent full name.');
      return;
    }
    if (cleanPhone.length !== 10) {
      setAddError('Please enter a valid 10-digit WhatsApp number.');
      return;
    }
    if (pinCandidate.length !== 4 || pinCandidate === '8005') {
      setAddError('Personal Agent PIN must be 4 digits and cannot be 8005 (Boss PIN).');
      return;
    }
    if (draft.some((a) => (a.loginPin || '').replace(/\D/g, '') === pinCandidate)) {
      setAddError('That PIN is already assigned to another agent. Please generate a unique PIN.');
      return;
    }

    const newAgent: TeamAgent = {
      id: `ag-${Date.now().toString().slice(-8)}`,
      name: trimmedName,
      phone: cleanPhone,
      specialty: newSpecialty.trim() || undefined,
      loginPin: pinCandidate,
      pendingCommissionDue: 0,
      defaultCommissionPercent: comm,
    };

    const nextRoster = [...draft, newAgent];
    setDraft(nextRoster);
    onSaveAgents(nextRoster);

    setNewName('');
    setNewPhone('');
    setNewSpecialty('');
    setNewCommission('20');
    setNewPin(generateUniqueAgentPin(nextRoster.map((a) => a.loginPin)));
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleSave = () => {
    setAddError(null);
    const usedPins = new Set<string>();
    const cleaned = draft.map((a) => {
      const liveMatch = agents.find((live) => live.id === a.id);
      let pin = (a.loginPin || '').replace(/\D/g, '');
      if (pin.length !== 4 || pin === '8005' || usedPins.has(pin)) {
        pin = generateUniqueAgentPin(Array.from(usedPins));
      }
      usedPins.add(pin);
      return {
        ...a,
        name: a.name.trim() || 'Field Agent',
        phone: normalizeIndianPhone(a.phone) || '',
        loginPin: pin,
        pendingCommissionDue: Math.max(
          0,
          Math.round(
            Number(liveMatch?.pendingCommissionDue ?? a.pendingCommissionDue ?? 0)
          )
        ),
        ...(typeof (liveMatch?.defaultCommissionPercent ?? a.defaultCommissionPercent) === 'number'
          ? {
              defaultCommissionPercent:
                liveMatch?.defaultCommissionPercent ?? a.defaultCommissionPercent,
            }
          : {}),
      };
    });
    setDraft(cleaned);
    onSaveAgents(cleaned);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white overflow-hidden no-print">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        className="flex w-full min-h-[54px] items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-neutral-50 transition-colors"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <Users className="h-4 w-4 text-neutral-950 shrink-0" aria-hidden="true" />
          <span className="font-display text-sm font-bold text-neutral-950">
            Manage Team, Unique PINs &amp; Commission Ledger ({agents.length} Agents)
          </span>
          {lockedCount > 0 && (
            <span className="text-xs font-extrabold text-red-700 tabular-nums">
              · {lockedCount} Locked (₹{totalDue.toLocaleString('en-IN')} Due)
            </span>
          )}
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-neutral-500 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 text-neutral-500 shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="border-t border-neutral-200 p-4 sm:p-5 space-y-5">
          <p className="text-xs text-neutral-500">
            Every field agent has their own <strong>unique 4-digit Personal Login PIN</strong> (no shared PIN). Only Boss ({BUSINESS.proprietor}) can view PINs, add/remove agents, or unlock pending cash commission balances.
          </p>

          {/* Add New Agent Form */}
          <form
            onSubmit={handleAddAgent}
            className="rounded-xl border border-neutral-300 bg-neutral-50 p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-neutral-950">
              <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Add New Field Agent (Issues Unique 4-Digit PIN)</span>
            </div>

            {addError && (
              <p
                role="alert"
                className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-900"
              >
                {addError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Agent full name"
                className="w-full min-h-[40px] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-950 focus:border-neutral-950"
              />
              <input
                type="tel"
                inputMode="numeric"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value.replace(/[^\d]/g, '').slice(0, 12))}
                placeholder="10-digit WhatsApp number"
                className="w-full min-h-[40px] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-950 tabular-nums focus:border-neutral-950"
              />
              <input
                type="text"
                value={newSpecialty}
                onChange={(e) => setNewSpecialty(e.target.value)}
                placeholder="Area / Specialty (optional)"
                className="w-full min-h-[40px] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-950 focus:border-neutral-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-xs">
                  <span className="text-neutral-500 font-medium shrink-0">Comm.%</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={newCommission}
                    onChange={(e) => setNewCommission(e.target.value)}
                    className="w-full font-bold text-neutral-950 tabular-nums focus:outline-none"
                  />
                </label>
                <div className="flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2 py-1">
                  <KeyRound className="h-3.5 w-3.5 text-neutral-500 shrink-0" aria-hidden="true" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    aria-label="New agent unique 4-digit PIN"
                    className="w-full text-xs font-extrabold tracking-widest text-neutral-950 tabular-nums focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setNewPin(generateUniqueAgentPin(draft.map((a) => a.loginPin)))
                    }
                    title="Generate new unique PIN"
                    aria-label="Generate new unique PIN"
                    className="text-neutral-500 hover:text-neutral-950 shrink-0"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[42px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-neutral-950 px-4 py-2 text-xs font-bold text-white hover:bg-neutral-800 transition-colors"
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Add Agent &amp; Save PIN</span>
            </button>
          </form>

          {draft.length === 0 ? (
            <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-6 text-center space-y-1">
              <p className="text-sm font-bold text-neutral-900">
                No active agents added yet
              </p>
              <p className="text-xs text-neutral-500">
                Add your first field technician above or approve a Partner Application to issue their unique 4-digit login PIN.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {draft.map((agent, idx) => {
                const live = agents.find((a) => a.id === agent.id) || agent;
                const due = Math.max(
                  0,
                  Math.round(Number(live.pendingCommissionDue || 0))
                );
                const isLocked = due > 0;
                const cleanPhone = normalizeIndianPhone(agent.phone);
                const pinWaUrl = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(
                  `Hi ${agent.name}, here is your personal login PIN for ${BUSINESS.name}:\n\nPersonal Agent PIN: ${agent.loginPin || '----'}\nCommission Rate: ${agent.defaultCommissionPercent ?? 20}% Company / ${100 - (agent.defaultCommissionPercent ?? 20)}% Your Share\n\nKeep this PIN private. Tap the Lock icon in the app and enter your 4-digit PIN to open your personal job dashboard.`
                )}`;

                return (
                  <div
                    key={agent.id}
                    className={`rounded-xl border p-3.5 space-y-2.5 ${
                      isLocked
                        ? 'bg-red-50/70 border-red-300'
                        : 'bg-neutral-50 border-neutral-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold text-neutral-500">
                        Agent {idx + 1}
                        {typeof agent.defaultCommissionPercent === 'number' && (
                          <span className="ml-1 font-semibold text-neutral-600 tabular-nums">
                            · {agent.defaultCommissionPercent}% Comm.
                          </span>
                        )}
                      </p>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[11px] font-extrabold tabular-nums ${
                            isLocked ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {isLocked
                            ? `LOCKED — ₹${due.toLocaleString('en-IN')} Due 🔒`
                            : 'ACTIVE ✅'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveAgent(agent.id)}
                          aria-label={`Remove agent ${agent.name}`}
                          className="text-neutral-400 hover:text-red-700 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={agent.name}
                      onChange={(e) => handleChange(agent.id, 'name', e.target.value)}
                      placeholder="Agent name"
                      className="w-full min-h-[38px] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-950 focus:border-neutral-950"
                    />
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={agent.phone}
                      onChange={(e) => handleChange(agent.id, 'phone', e.target.value)}
                      placeholder="10-digit WhatsApp number"
                      className="w-full min-h-[38px] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-950 tabular-nums focus:border-neutral-950"
                    />

                    {/* Personal Unique 4-Digit Login PIN */}
                    <div className="flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3 py-1.5">
                      <KeyRound className="h-3.5 w-3.5 text-neutral-600 shrink-0" aria-hidden="true" />
                      <span className="text-[11px] font-semibold text-neutral-500 shrink-0">
                        PIN:
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={agent.loginPin || ''}
                        onChange={(e) => handleChange(agent.id, 'loginPin', e.target.value)}
                        aria-label={`Personal login PIN for ${agent.name}`}
                        className="w-full text-sm font-extrabold tracking-[0.2em] text-neutral-950 tabular-nums focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRegeneratePin(agent.id)}
                        title="Generate new unique PIN"
                        className="text-neutral-500 hover:text-neutral-950 shrink-0"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                      {cleanPhone.length === 10 && agent.loginPin && (
                        <a
                          href={pinWaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Send PIN on WhatsApp"
                          aria-label={`Send login PIN to ${agent.name} on WhatsApp`}
                          className="text-emerald-700 hover:text-emerald-800 shrink-0"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </a>
                      )}
                    </div>

                    {isLocked && (
                      <button
                        type="button"
                        onClick={() => onUnlockAgent(agent.id)}
                        className="flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
                      >
                        <LockOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Commission Received — Unlock Agent</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {draft.length > 0 && (
            <div className="flex items-center justify-end gap-3 pt-1">
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Saved!
                </span>
              )}
              <button
                type="button"
                onClick={handleSave}
                className="min-h-[42px] rounded-xl bg-neutral-950 px-5 py-2 text-xs font-semibold text-white hover:bg-neutral-800 transition-colors"
              >
                Save Team Roster &amp; PINs
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
