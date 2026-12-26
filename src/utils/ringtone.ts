/**
 * Synthesized Urban Company-style loud continuous ringtone & vibration alert
 * using the Web Audio API (zero external MP3 files required).
 */

let audioCtx: AudioContext | null = null;
let loopTimer: number | null = null;
let playing = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  return audioCtx;
}

export function unlockAudioContext(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {
      // Browser may require a direct tap before resuming audio
    });
  }
}

function playBellTone(
  ctx: AudioContext,
  frequency: number,
  startOffset: number,
  duration: number,
  volume = 0.28
): void {
  const start = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const harmonic = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(frequency, start);

  harmonic.type = 'sine';
  harmonic.frequency.setValueAtTime(frequency * 2, start);

  const harmonicGain = ctx.createGain();
  harmonicGain.gain.setValueAtTime(0.28, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  harmonic.connect(harmonicGain);
  harmonicGain.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  harmonic.start(start);
  osc.stop(start + duration + 0.02);
  harmonic.stop(start + duration + 0.02);
}

function triggerChimeBurst(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([400, 150, 400, 150, 400]);
    } catch {
      // Ignore vibration rejection on unsupported devices
    }
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }

  try {
    // Urgent ascending 4-note service-partner alert cadence
    playBellTone(ctx, 880, 0.0, 0.24, 0.34);     // A5
    playBellTone(ctx, 1108.73, 0.16, 0.24, 0.34); // C#6
    playBellTone(ctx, 1318.51, 0.32, 0.30, 0.38); // E6
    playBellTone(ctx, 1760, 0.50, 0.42, 0.36);    // A6

    // Double echo ring
    playBellTone(ctx, 1318.51, 0.88, 0.20, 0.30);
    playBellTone(ctx, 1760, 1.04, 0.34, 0.34);
  } catch {
    // Ignore transient audio scheduling error
  }
}

export function startOrderRingtone(): void {
  if (playing) return;
  playing = true;
  triggerChimeBurst();
  loopTimer = window.setInterval(() => {
    if (!playing) return;
    triggerChimeBurst();
  }, 1900);
}

export function stopOrderRingtone(): void {
  playing = false;
  if (loopTimer !== null) {
    window.clearInterval(loopTimer);
    loopTimer = null;
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore vibration stop error
    }
  }
}

export function isRingtonePlaying(): boolean {
  return playing;
}
