/**
 * Looping job alarm: sound + vibration that keep going until stop() is called.
 * Side effects are injected so the start/stop rules are testable without a device.
 */
export interface AlarmDeps {
  startVibration(): void;
  stopVibration(): void;
  startSound(): void;
  stopSound(): void;
}

export interface JobAlarm {
  start(): void;
  stop(): void;
  isRinging(): boolean;
}

export function createJobAlarm(deps: AlarmDeps): JobAlarm {
  let ringing = false;
  return {
    start() {
      if (ringing) return;
      ringing = true;
      deps.startVibration();
      deps.startSound();
    },
    stop() {
      if (!ringing) return;
      ringing = false;
      deps.stopVibration();
      deps.stopSound();
    },
    isRinging: () => ringing,
  };
}

/** The job to ring for: the earliest open job the worker has not silenced. */
export function pickAlarmJob<T extends { id: string }>(
  openJobs: readonly T[],
  silencedIds: ReadonlySet<string>
): T | undefined {
  return openJobs.find((job) => !silencedIds.has(job.id));
}

/** What the phone says aloud for an open job (Rapido-style voice announcement). */
export function jobAnnouncement(job: {
  serviceName: string;
  totalAmount: string | number;
  scheduledStartTime: string;
  addressSummary?: string | null;
}): string {
  const d = new Date(job.scheduledStartTime);
  const when = Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', hour: 'numeric', minute: '2-digit' });
  const parts = [
    'New job request.',
    `${job.serviceName.replace('&', 'and')}.`,
    `${job.totalAmount} rupees.`,
    when && `${when}.`,
    job.addressSummary && `${job.addressSummary.replace(/\s+/g, ' ')}.`,
    'Tap accept to take this job.',
  ];
  return parts.filter(Boolean).join(' ');
}
