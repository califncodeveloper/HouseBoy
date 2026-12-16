import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BookingSummaryDto } from '@house-boy/shared';
import { claimOpenJob, fetchOpenJobs } from '../services/worker.service';
import { createNativeJobAlarm, duckAlarmSound } from '../services/jobAlarmNative';
import * as Speech from 'expo-speech';
import { jobAnnouncement, pickAlarmJob, type JobAlarm } from '../services/jobAlarm';

export const OPEN_JOBS_KEY = ['worker', 'open-jobs'] as const;
const POLL_MS = 5_000;
const SPEAK_REPEAT_MS = 12_000;

function errorCode(err: unknown): string | undefined {
  return (err as { response?: { data?: { error?: { code?: string } } } })?.response?.data?.error?.code;
}

/**
 * Rings (sound + vibration) while any claimable job is open and stops the moment
 * the worker accepts or silences it, or another worker takes it (it leaves the list).
 */
export function useJobAlarm(enabled: boolean) {
  const queryClient = useQueryClient();
  const alarmRef = useRef<JobAlarm | null>(null);
  const [silenced, setSilenced] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);

  const { data: openJobs = [] } = useQuery<BookingSummaryDto[]>({
    queryKey: OPEN_JOBS_KEY,
    queryFn: fetchOpenJobs,
    enabled,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
    retry: false,
  });

  const jobs = useMemo(() => openJobs.filter((j) => !silenced.has(j.id)), [openJobs, silenced]);
  const current = useMemo(() => pickAlarmJob(openJobs, silenced), [openJobs, silenced]);

  useEffect(() => {
    alarmRef.current ??= createNativeJobAlarm();
    if (enabled && current) alarmRef.current.start();
    else alarmRef.current.stop();
  }, [enabled, current]);

  useEffect(() => () => alarmRef.current?.stop(), []);

  // Read the job out loud, repeating until it is accepted, silenced or taken by someone else.
  useEffect(() => {
    if (!enabled || !current) return;
    const text = jobAnnouncement(current);
    const restore = () => duckAlarmSound(false);
    const speak = () =>
      Speech.speak(text, {
        language: 'en-IN',
        rate: 0.95,
        onStart: () => duckAlarmSound(true),
        onDone: restore,
        onStopped: restore,
        onError: restore,
      });
    speak();
    const timer = setInterval(speak, SPEAK_REPEAT_MS);
    return () => {
      clearInterval(timer);
      void Speech.stop();
      restore();
    };
  }, [enabled, current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const claim = useMutation({
    mutationFn: (bookingId: string) => claimOpenJob(bookingId),
    onSuccess: () => {
      setNotice(null);
      void queryClient.invalidateQueries({ queryKey: ['worker'] });
    },
    onError: (err) => {
      const code = errorCode(err);
      setNotice(
        code === 'JOB_ALREADY_TAKEN' || code === 'JOB_NO_LONGER_AVAILABLE'
          ? 'Another professional accepted this job first.'
          : code === 'WORKER_SCHEDULE_CONFLICT'
            ? 'This job clashes with one of your bookings.'
            : 'Could not accept the job. Please try again.'
      );
      void queryClient.invalidateQueries({ queryKey: OPEN_JOBS_KEY });
    },
  });

  const accept = useCallback((bookingId: string) => claim.mutate(bookingId), [claim]);

  const silence = useCallback((bookingId: string) => {
    setNotice(null);
    setSilenced((prev) => new Set(prev).add(bookingId));
  }, []);

  return {
    jobs,
    accept,
    silence,
    acceptingId: claim.isPending ? claim.variables : null,
    notice,
  };
}
