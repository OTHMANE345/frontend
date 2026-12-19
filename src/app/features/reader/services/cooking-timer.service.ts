import { Injectable, computed, inject, signal } from '@angular/core';
import { ToastService } from '../../../shared/ui/toast/toast.service';

export type TimerStatus = 'idle' | 'running' | 'paused' | 'done';

export interface CookingTimer {
  /** Id de l'étape associée. */
  id: string;
  label: string;
  durationMs: number;
  status: TimerStatus;
  /** Horodatage de fin (si running). */
  endsAt: number | null;
  /** Temps restant figé (si idle/paused/done). */
  remainingMs: number;
}

/**
 * Minuteurs de cuisson. Service global : un minuteur continue de tourner quand on change d'étape.
 * Le temps restant est calculé à partir d'un horodatage de fin (pas de dérive si l'onglet est en arrière-plan).
 */
@Injectable({ providedIn: 'root' })
export class CookingTimerService {
  private readonly toast = inject(ToastService);

  private readonly _timers = signal<CookingTimer[]>([]);
  /** Horloge partagée, rafraîchie uniquement quand au moins un minuteur tourne. */
  private readonly now = signal(Date.now());
  private intervalId: ReturnType<typeof setInterval> | null = null;

  readonly timers = this._timers.asReadonly();
  readonly running = computed(() => this._timers().filter((t) => t.status === 'running'));

  get(id: string): CookingTimer | undefined {
    return this._timers().find((t) => t.id === id);
  }

  /** Temps restant en ms (réactif : à appeler dans un template ou un computed). */
  remaining(timer: CookingTimer): number {
    if (timer.status !== 'running' || timer.endsAt == null) return timer.remainingMs;
    return Math.max(0, timer.endsAt - this.now());
  }

  /** Crée le minuteur s'il n'existe pas (sans le démarrer). */
  ensure(id: string, label: string, minutes: number): void {
    if (this.get(id)) return;
    const durationMs = minutes * 60_000;
    this._timers.update((list) => [...list, { id, label, durationMs, status: 'idle', endsAt: null, remainingMs: durationMs }]);
  }

  start(id: string): void {
    this.patch(id, (t) => ({ ...t, status: 'running', endsAt: Date.now() + t.remainingMs }));
    this.requestNotificationPermission();
    this.startTicking();
  }

  pause(id: string): void {
    this.patch(id, (t) => ({ ...t, status: 'paused', remainingMs: this.remaining(t), endsAt: null }));
  }

  reset(id: string): void {
    this.patch(id, (t) => ({ ...t, status: 'idle', endsAt: null, remainingMs: t.durationMs }));
  }

  /** Ajoute (ou retire) du temps, ex : +1 min. */
  adjust(id: string, deltaMs: number): void {
    this.patch(id, (t) => {
      const remainingMs = Math.max(0, this.remaining(t) + deltaMs);
      return t.status === 'running'
        ? { ...t, endsAt: Date.now() + remainingMs }
        : { ...t, status: t.status === 'done' ? 'paused' : t.status, remainingMs };
    });
  }

  clearAll(): void {
    this._timers.set([]);
    this.stopTicking();
  }

  // ------------------------------------------------------------------

  private tick(): void {
    this.now.set(Date.now());
    for (const timer of this._timers()) {
      if (timer.status === 'running' && this.remaining(timer) <= 0) {
        this.patch(timer.id, (t) => ({ ...t, status: 'done', endsAt: null, remainingMs: 0 }));
        this.notifyDone(timer.label);
      }
    }
    if (!this.running().length) this.stopTicking();
  }

  private startTicking(): void {
    if (this.intervalId == null) this.intervalId = setInterval(() => this.tick(), 500);
  }

  private stopTicking(): void {
    if (this.intervalId != null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  private patch(id: string, fn: (t: CookingTimer) => CookingTimer): void {
    this._timers.update((list) => list.map((t) => (t.id === id ? fn(t) : t)));
  }

  private notifyDone(label: string): void {
    const message = `⏰ Time's up: ${label}`;
    this.toast.info(message);
    this.beep();
    if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
      new Notification('Heirloom Kitchen', { body: message });
    }
    navigator.vibrate?.([300, 150, 300]);
  }

  private requestNotificationPermission(): void {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => undefined);
    }
  }

  /** Petit signal sonore généré (aucun fichier audio à télécharger). */
  private beep(): void {
    try {
      const ctx = new AudioContext();
      [0, 0.35, 0.7].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.25, ctx.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.3);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.3);
      });
      setTimeout(() => ctx.close(), 1500);
    } catch {
      // Audio indisponible : le toast suffit.
    }
  }
}
