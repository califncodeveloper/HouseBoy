import React, { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../hooks/useAuth';
import { OPEN_JOBS_KEY, useJobAlarm } from '../hooks/useJobAlarm';
import { registerDeviceForPush } from '../services/push.service';
import { JobAlarmModal } from './JobAlarmModal';

/** Mounted once in the worker layout: registers for push and rings on new open jobs. */
export const WorkerJobAlarm: React.FC = () => {
  const { isWorkerApproved } = useAuth();
  const queryClient = useQueryClient();
  const { jobs, accept, silence, acceptingId, notice } = useJobAlarm(Boolean(isWorkerApproved));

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
