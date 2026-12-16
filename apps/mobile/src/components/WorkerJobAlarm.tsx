import React, { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../hooks/useAuth';
import { OPEN_JOBS_KEY, useJobAlarm } from '../hooks/useJobAlarm';
import { registerDeviceForPush } from '../services/push.service';
import { apiClient } from '../services/apiClient';
import { useAuthStore } from '../store/auth.store';
import { JobAlarmModal } from './JobAlarmModal';

/** Mounted once in the worker layout: registers for push and rings on new open jobs. */
export const WorkerJobAlarm: React.FC = () => {
  const { isWorkerApproved, isWorkerPending } = useAuth();
  const queryClient = useQueryClient();
  const { jobs, accept, silence, acceptingId, notice } = useJobAlarm(Boolean(isWorkerApproved));

  // Approval happens on the server while the app is open: re-read the profile quietly until it flips.
  useEffect(() => {
    if (!isWorkerPending) return;
    const timer = setInterval(() => {
      apiClient
        .get('/auth/me')
        .then((res) => useAuthStore.getState().setBackendProfile(res.data.data))
        .catch(() => {});
    }, 15_000);
    return () => clearInterval(timer);
  }, [isWorkerPending]);

  useEffect(() => {
    if (isWorkerApproved) void registerDeviceForPush();
  }, [isWorkerApproved]);

  // A push can arrive between polls: refresh immediately so the alarm starts without delay.
  useEffect(() => {
    if (!isWorkerApproved) return;
    const sub = Notifications.addNotificationReceivedListener((n) => {
      if (n.request.content.data?.type === 'new_job_alarm') {
        void queryClient.invalidateQueries({ queryKey: OPEN_JOBS_KEY });
      }
    });
    return () => sub.remove();
  }, [isWorkerApproved, queryClient]);

  return <JobAlarmModal jobs={jobs} onAccept={accept} onSilence={silence} acceptingId={acceptingId ?? null} notice={notice} />;
};
