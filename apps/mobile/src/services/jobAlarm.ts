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
