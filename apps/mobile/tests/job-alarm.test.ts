import { createJobAlarm, pickAlarmJob } from '../src/services/jobAlarm';

function makeAlarm() {
  const calls: string[] = [];
  const alarm = createJobAlarm({
    startVibration: () => calls.push('vib+'),
    stopVibration: () => calls.push('vib-'),
    startSound: () => calls.push('snd+'),
    stopSound: () => calls.push('snd-'),
  });
  return { alarm, calls };
}

describe('job alarm', () => {
  it('starts sound and vibration together, once, and keeps ringing until stopped', () => {
    const { alarm, calls } = makeAlarm();
    alarm.start();
    alarm.start();
    expect(alarm.isRinging()).toBe(true);
    expect(calls).toEqual(['vib+', 'snd+']);
  });

  it('stops both and ignores a second stop', () => {
    const { alarm, calls } = makeAlarm();
    alarm.start();
    alarm.stop();
    alarm.stop();
    expect(alarm.isRinging()).toBe(false);
    expect(calls).toEqual(['vib+', 'snd+', 'vib-', 'snd-']);
  });

  it('does nothing when stopped without ever ringing', () => {
    const { alarm, calls } = makeAlarm();
    alarm.stop();
    expect(calls).toEqual([]);
  });

  it('can ring again after being stopped', () => {
    const { alarm, calls } = makeAlarm();
    alarm.start();
    alarm.stop();
    alarm.start();
    expect(calls.filter((c) => c === 'snd+')).toHaveLength(2);
  });
});

describe('pickAlarmJob', () => {
  const jobs = [{ id: 'a' }, { id: 'b' }];

  it('rings for the first open job', () => {
    expect(pickAlarmJob(jobs, new Set())).toEqual({ id: 'a' });
  });

  it('skips jobs the worker silenced', () => {
    expect(pickAlarmJob(jobs, new Set(['a']))).toEqual({ id: 'b' });
  });

  it('returns nothing, so the alarm stops, once a job is taken by someone else (leaves the list) or all are silenced', () => {
    expect(pickAlarmJob([], new Set())).toBeUndefined();
    expect(pickAlarmJob(jobs, new Set(['a', 'b']))).toBeUndefined();
  });
});
