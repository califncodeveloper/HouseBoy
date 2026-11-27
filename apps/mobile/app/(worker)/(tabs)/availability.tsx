import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Switch,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  AvailabilityExceptionType,
  WorkerVerificationStatus,
  type DayAvailabilityDto,
} from '@house-boy/shared';
import {
  useCreateWorkerAvailabilityExceptionMutation,
  useDeleteWorkerAvailabilityExceptionMutation,
  useUpdateWorkerWeeklyAvailabilityMutation,
  useWorkerAvailabilityExceptionsQuery,
  useWorkerProfileQuery,
  useWorkerWeeklyAvailabilityQuery,
} from '../../../src/hooks/useWorkerQueries';
import { extractWorkerApiError } from '../../../src/services/worker.service';
import { HBAlert, HBButton, HBTextInput, LoadingSkeleton } from '../../../src/components';
import { colors } from '../../../src/theme/colors';

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon through Sun

const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

function buildDefaultSchedule(): DayAvailabilityDto[] {
  return [0, 1, 2, 3, 4, 5, 6].map((dow) => ({
    dayOfWeek: dow,
    dayName: DAY_NAMES[dow] ?? 'Unknown',
    isEnabled: dow >= 1 && dow <= 5, // Mon-Fri enabled by default
    periods: dow >= 1 && dow <= 5 ? [{ startTime: '09:00', endTime: '18:00' }] : [],
  }));
}

export default function WorkerAvailabilityScreen() {
  const router = useRouter();
  const { data: profile } = useWorkerProfileQuery(true);
  const {
    data: weeklyData,
    isLoading: isLoadingWeekly,
    isError: isWeeklyError,
    error: weeklyError,
    refetch: refetchWeekly,
    isRefetching: isRefetchingWeekly,
  } = useWorkerWeeklyAvailabilityQuery(true);

  const {
    data: exceptions,
    isLoading: isLoadingExceptions,
    refetch: refetchExceptions,
  } = useWorkerAvailabilityExceptionsQuery();

  const updateWeeklyMutation = useUpdateWorkerWeeklyAvailabilityMutation();
  const createExceptionMutation = useCreateWorkerAvailabilityExceptionMutation();
  const deleteExceptionMutation = useDeleteWorkerAvailabilityExceptionMutation();

  // Support both uppercase and lowercase verification status across API contracts
  const rawStatus = (profile?.verificationStatus as string | undefined)?.toLowerCase();
  const isApproved =
    (rawStatus === 'approved' || profile?.verificationStatus === WorkerVerificationStatus.APPROVED) &&
    Boolean(profile?.isVerified);

  // Local schedule state initialized or edited
  const [editedSchedule, setEditedSchedule] = useState<DayAvailabilityDto[] | null>(null);
  const activeSchedule = editedSchedule ?? (weeklyData?.schedule?.length ? weeklyData.schedule : buildDefaultSchedule());
  const setSchedule = (updater: React.SetStateAction<DayAvailabilityDto[]>) => {
    setEditedSchedule((prev) => {
      const current = prev ?? (weeklyData?.schedule?.length ? weeklyData.schedule : buildDefaultSchedule());
      return typeof updater === 'function' ? updater(current) : updater;
    });
  };

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // New leave/exception modal state
  const [showAddLeave, setShowAddLeave] = useState(false);
  const [leaveDate, setLeaveDate] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [isFullDay, setIsFullDay] = useState(true);
  const [leaveStartTime, setLeaveStartTime] = useState('13:00');
  const [leaveEndTime, setLeaveEndTime] = useState('14:00');

  const sortedSchedule = useMemo(() => {
    if (!activeSchedule || activeSchedule.length === 0) return [];
    return [...activeSchedule].sort((a, b) => {
      const idxA = DAY_ORDER.indexOf(a.dayOfWeek);
      const idxB = DAY_ORDER.indexOf(b.dayOfWeek);
      return idxA - idxB;
    });
  }, [activeSchedule]);

  const handleToggleDay = (dayOfWeek: number, enabled: boolean) => {
    setSchedule((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek !== dayOfWeek) return d;
        return {
          ...d,
          isEnabled: enabled,
          periods:
            enabled && d.periods.length === 0
              ? [{ startTime: '09:00', endTime: '18:00' }]
              : d.periods,
        };
      })
    );
  };

  const handleUpdatePeriod = (
    dayOfWeek: number,
    periodIndex: number,
    field: 'startTime' | 'endTime',
    value: string
  ) => {
    setSchedule((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek !== dayOfWeek) return d;
        const newPeriods = [...d.periods];
        if (newPeriods[periodIndex]) {
          newPeriods[periodIndex] = {
            ...newPeriods[periodIndex]!,
            [field]: value,
          };
        }
        return { ...d, periods: newPeriods };
      })
    );
  };

  const handleAddSplitPeriod = (dayOfWeek: number) => {
    setSchedule((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek !== dayOfWeek) return d;
        // Sensible default split: if first period is 09:00-18:00, adjust first to 09:00-13:00 and add 14:00-18:00
        const currentFirst = d.periods[0];
        if (currentFirst && currentFirst.startTime === '09:00' && currentFirst.endTime === '18:00') {
          return {
            ...d,
            periods: [
              { startTime: '09:00', endTime: '13:00' },
              { startTime: '14:00', endTime: '18:00' },
            ],
          };
        }
        // General non-overlapping split calculation
        const lastPeriod = d.periods[d.periods.length - 1];
        let nextStart = '14:00';
        let nextEnd = '18:00';
        if (lastPeriod) {
          const [eh, em] = lastPeriod.endTime.split(':').map(Number);
          const endMinutes = (eh ?? 12) * 60 + (em ?? 0);
          if (endMinutes <= 12 * 60) {
            nextStart = '14:00';
            nextEnd = '18:00';
          } else if (endMinutes < 20 * 60) {
            const startH = Math.min(eh ?? 14 + 1, 22);
            nextStart = `${String(startH).padStart(2, '0')}:00`;
            nextEnd = `${String(Math.min(startH + 2, 23)).padStart(2, '0')}:00`;
          }
        }
        const newPeriods = [
          ...d.periods,
          { startTime: nextStart, endTime: nextEnd },
        ];
        return { ...d, periods: newPeriods };
      })
    );
  };

  const handleRemovePeriod = (dayOfWeek: number, periodIndex: number) => {
    setSchedule((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek !== dayOfWeek) return d;
        const newPeriods = d.periods.filter((_, idx) => idx !== periodIndex);
        return {
          ...d,
          periods: newPeriods,
          isEnabled: newPeriods.length > 0,
        };
      })
    );
  };

  const handleSaveWeekly = async () => {
    setFeedback(null);
    if (!isApproved) {
      setFeedback({
        type: 'error',
        message: 'Only approved workers can update availability schedule.',
      });
      return;
    }

    // Ensure all 7 days (0..6) are present in the payload
    const completeSchedule: DayAvailabilityDto[] = [];
    for (let dow = 0; dow <= 6; dow++) {
      const existing = activeSchedule.find((d) => d.dayOfWeek === dow);
      if (existing) {
        completeSchedule.push({
          ...existing,
          // If disabled, ensure periods are cleared so no stale times trigger validation
          periods: existing.isEnabled ? existing.periods : [],
        });
      } else {
        completeSchedule.push({
          dayOfWeek: dow,
          dayName: DAY_NAMES[dow] ?? 'Unknown',
          isEnabled: false,
          periods: [],
        });
      }
    }

    // Client-side validation: format (HH:mm), start < end, non-overlapping periods
    const timeHHMMRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
    for (const d of completeSchedule) {
      if (d.isEnabled) {
        if (d.periods.length === 0) {
          setFeedback({
            type: 'error',
            message: `${d.dayName} is marked enabled but has no working hours configured.`,
          });
          return;
        }
        for (const p of d.periods) {
          if (!timeHHMMRegex.test(p.startTime) || !timeHHMMRegex.test(p.endTime)) {
            setFeedback({
              type: 'error',
              message: `${d.dayName}: Time must be in valid 24-hour HH:mm format (e.g. 09:00).`,
            });
            return;
          }
          const [sh, sm] = p.startTime.split(':').map(Number);
          const [eh, em] = p.endTime.split(':').map(Number);
          const sMinutes = (sh ?? 0) * 60 + (sm ?? 0);
          const eMinutes = (eh ?? 0) * 60 + (em ?? 0);
          if (sMinutes >= eMinutes) {
            setFeedback({
              type: 'error',
              message: `${d.dayName}: Start time (${p.startTime}) must be strictly earlier than end time (${p.endTime}).`,
            });
            return;
          }
        }

        // Check for overlapping periods within the day
        const sorted = [...d.periods].sort((a, b) => {
          const [aH, aM] = a.startTime.split(':').map(Number);
          const [bH, bM] = b.startTime.split(':').map(Number);
          return (aH ?? 0) * 60 + (aM ?? 0) - ((bH ?? 0) * 60 + (bM ?? 0));
        });
        for (let i = 0; i < sorted.length - 1; i++) {
          const cur = sorted[i]!;
          const next = sorted[i + 1]!;
          const [curEndH, curEndM] = cur.endTime.split(':').map(Number);
          const [nextStartH, nextStartM] = next.startTime.split(':').map(Number);
          if ((curEndH ?? 0) * 60 + (curEndM ?? 0) > (nextStartH ?? 0) * 60 + (nextStartM ?? 0)) {
            setFeedback({
              type: 'error',
              message: `${d.dayName}: Working periods overlap (${cur.startTime}-${cur.endTime} and ${next.startTime}-${next.endTime}).`,
            });
            return;
          }
        }
      }
    }

    try {
      await updateWeeklyMutation.mutateAsync({ schedule: completeSchedule });
      setEditedSchedule(null); // Clear local edited state so fresh query cache is used
      setFeedback({
        type: 'success',
        message: 'Weekly availability schedule saved successfully (Asia/Kolkata timezone).',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: extractWorkerApiError(err, 'Failed to save weekly schedule.'),
      });
    }
  };

  const handleCreateLeave = async () => {
    setFeedback(null);
    if (!leaveDate.trim()) {
      setFeedback({ type: 'error', message: 'Please select or enter a valid date (YYYY-MM-DD).' });
      return;
    }

    try {
      await createExceptionMutation.mutateAsync({
        exceptionDate: leaveDate.trim(),
        exceptionType: AvailabilityExceptionType.LEAVE,
        startTime: isFullDay ? null : leaveStartTime,
        endTime: isFullDay ? null : leaveEndTime,
        reason: leaveReason.trim() || undefined,
      });

      setShowAddLeave(false);
      setLeaveDate('');
      setLeaveReason('');
      setIsFullDay(true);
      setFeedback({ type: 'success', message: 'Leave scheduled successfully.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: extractWorkerApiError(err, 'Failed to schedule leave.'),
      });
    }
  };

  const handleDeleteLeave = async (exceptionId: string) => {
    try {
      await deleteExceptionMutation.mutateAsync(exceptionId);
      setFeedback({ type: 'success', message: 'Leave entry cancelled.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: extractWorkerApiError(err, 'Failed to cancel leave entry.'),
      });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          testID="availability-back-button"
        >
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Working Availability</Text>
        <View style={{ width: 50 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetchingWeekly}
            onRefresh={() => {
              void refetchWeekly();
              void refetchExceptions();
            }}
          />
        }
      >
        {feedback && (
          <HBAlert
            type={feedback.type}
            message={feedback.message}
          />
        )}

        {/* Timezone Note */}
        <View style={styles.infoBanner}>
          <Text style={styles.infoBannerTitle}>Timezone: Asia/Kolkata (UTC+05:30)</Text>
          <Text style={styles.infoBannerText}>
            All hours and appointments adhere to Chennai local time. The booking engine uses these
            slots to match you with customers.
          </Text>
        </View>

        {!isApproved && (
          <View style={styles.warningCard}>
            <Text style={styles.warningTitle}>Profile Approval Required</Text>
            <Text style={styles.warningText}>
              Your profile is currently pending verification. You can review scheduling settings,
              but availability will not be activated until an administrator approves your profile.
            </Text>
          </View>
        )}

        {/* Weekly Schedule Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Weekly Working Hours</Text>
          <Text style={styles.sectionSubtitle}>Toggle working days and customize hours/breaks</Text>
        </View>

        {isLoadingWeekly ? (
          <LoadingSkeleton height={180} />
        ) : isWeeklyError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>
              {extractWorkerApiError(weeklyError, 'Failed to load schedule.')}
            </Text>
          </View>
        ) : (
          <View style={styles.card}>
            {sortedSchedule.map((day) => (
              <View key={day.dayOfWeek} style={styles.dayRow}>
                <View style={styles.dayTopBar}>
                  <View>
                    <Text style={styles.dayName}>{day.dayName}</Text>
                    <Text style={styles.dayStatus}>
                      {day.isEnabled ? 'Working Day' : 'Unavailable / Day Off'}
                    </Text>
                  </View>
                  <Switch
                    value={day.isEnabled}
                    disabled={!isApproved}
                    onValueChange={(val) => handleToggleDay(day.dayOfWeek, val)}
                  />
                </View>

                {day.isEnabled && (
                  <View style={styles.periodsContainer}>
                    {day.periods.map((period, pIdx) => (
                      <View key={pIdx} style={styles.periodRow}>
                        <View style={styles.timeInputCol}>
                          <Text style={styles.timeLabel}>Start</Text>
                          <HBTextInput
                            value={period.startTime}
                            onChangeText={(val) =>
                              handleUpdatePeriod(day.dayOfWeek, pIdx, 'startTime', val)
                            }
                            placeholder="09:00"
                            style={styles.timeInput}
                          />
                        </View>
                        <Text style={styles.timeSeparator}>to</Text>
                        <View style={styles.timeInputCol}>
                          <Text style={styles.timeLabel}>End</Text>
                          <HBTextInput
                            value={period.endTime}
                            onChangeText={(val) =>
                              handleUpdatePeriod(day.dayOfWeek, pIdx, 'endTime', val)
                            }
                            placeholder="18:00"
                            style={styles.timeInput}
                          />
                        </View>
                        {day.periods.length > 1 && (
                          <TouchableOpacity
                            onPress={() => handleRemovePeriod(day.dayOfWeek, pIdx)}
                            style={styles.removePeriodBtn}
                          >
                            <Text style={styles.removePeriodText}>✕</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    ))}

                    {day.periods.length === 1 && (
                      <TouchableOpacity
                        onPress={() => handleAddSplitPeriod(day.dayOfWeek)}
                        style={styles.addPeriodBtn}
                      >
                        <Text style={styles.addPeriodBtnText}>+ Add Split Period / Break</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
            ))}

            <HBButton
              title="Save Weekly Schedule"
              onPress={handleSaveWeekly}
              loading={updateWeeklyMutation.isPending}
              disabled={!isApproved}
              style={{ marginTop: 16 }}
            />
          </View>
        )}

        {/* Leave & Availability Exceptions Section */}
        <View style={[styles.sectionHeaderRow, { marginTop: 28 }]}>
          <View>
            <Text style={styles.sectionTitle}>Leave & Exceptions</Text>
            <Text style={styles.sectionSubtitle}>
              Plan time off or one-time schedule overrides
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setShowAddLeave(!showAddLeave)}
            style={styles.actionPillBtn}
          >
            <Text style={styles.actionPillBtnText}>{showAddLeave ? 'Cancel' : '+ Request Leave'}</Text>
          </TouchableOpacity>
        </View>

        {showAddLeave && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Schedule Time Off</Text>
            <HBTextInput
              label="Date (YYYY-MM-DD)"
              value={leaveDate}
              onChangeText={setLeaveDate}
              placeholder="2026-12-15"
            />
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Full Day Leave</Text>
              <Switch value={isFullDay} onValueChange={setIsFullDay} />
            </View>

            {!isFullDay && (
              <View style={styles.periodRow}>
                <View style={styles.timeInputCol}>
                  <Text style={styles.timeLabel}>From (HH:mm)</Text>
                  <HBTextInput
                    value={leaveStartTime}
                    onChangeText={setLeaveStartTime}
                    placeholder="13:00"
                  />
                </View>
                <Text style={styles.timeSeparator}>to</Text>
                <View style={styles.timeInputCol}>
                  <Text style={styles.timeLabel}>Until (HH:mm)</Text>
                  <HBTextInput
                    value={leaveEndTime}
                    onChangeText={setLeaveEndTime}
                    placeholder="17:00"
                  />
                </View>
              </View>
            )}

            <HBTextInput
              label="Reason (Optional)"
              value={leaveReason}
              onChangeText={setLeaveReason}
              placeholder="Personal errand, doctor visit, etc."
            />

            <HBButton
              title="Confirm Leave"
              onPress={handleCreateLeave}
              loading={createExceptionMutation.isPending}
              style={{ marginTop: 12 }}
            />
          </View>
        )}

        {/* Upcoming Leave List */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Upcoming Time Off & Exceptions</Text>
          {isLoadingExceptions ? (
            <LoadingSkeleton height={60} />
          ) : !exceptions || exceptions.length === 0 ? (
            <Text style={styles.emptyText}>No upcoming leave or schedule exceptions recorded.</Text>
          ) : (
            exceptions.map((ex) => (
              <View key={ex.id} style={styles.exceptionItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.exceptionDate}>{ex.exceptionDate}</Text>
                  <Text style={styles.exceptionDetails}>
                    {ex.startTime && ex.endTime
                      ? `Partial Day: ${ex.startTime} - ${ex.endTime}`
                      : 'Full Day Unavailable'}
                  </Text>
                  {ex.reason && <Text style={styles.exceptionReason}>{ex.reason}</Text>}
                </View>
                <TouchableOpacity
                  onPress={() => handleDeleteLeave(ex.id)}
                  style={styles.cancelLeaveBtn}
                >
                  <Text style={styles.cancelLeaveText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary.DEFAULT,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.charcoal.DEFAULT,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  infoBanner: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: 16,
  },
  infoBannerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E40AF',
    marginBottom: 2,
  },
  infoBannerText: {
    fontSize: 12,
    color: '#1E3A8A',
    lineHeight: 16,
  },
  warningCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: 16,
  },
  warningTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 2,
  },
  warningText: {
    fontSize: 12,
    color: '#B45309',
    lineHeight: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.charcoal.DEFAULT,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  actionPillBtn: {
    backgroundColor: colors.primary.DEFAULT,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  actionPillBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.charcoal.DEFAULT,
    marginBottom: 12,
  },
  dayRow: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  dayTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dayName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.charcoal.DEFAULT,
  },
  dayStatus: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  periodsContainer: {
    marginTop: 10,
    paddingLeft: 6,
  },
  periodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  timeInputCol: {
    flex: 1,
  },
  timeLabel: {
    fontSize: 11,
    color: colors.text.muted,
    marginBottom: 2,
  },
  timeInput: {
    marginBottom: 0,
  },
  timeSeparator: {
    marginHorizontal: 8,
    fontSize: 12,
    color: colors.text.muted,
    alignSelf: 'center',
  },
  removePeriodBtn: {
    marginLeft: 8,
    padding: 8,
  },
  removePeriodText: {
    fontSize: 14,
    color: colors.status.error,
    fontWeight: 'bold',
  },
  addPeriodBtn: {
    paddingVertical: 6,
  },
  addPeriodBtnText: {
    fontSize: 12,
    color: colors.primary.DEFAULT,
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  switchLabel: {
    fontSize: 13,
    color: colors.charcoal.DEFAULT,
  },
  exceptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  exceptionDate: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.charcoal.DEFAULT,
  },
  exceptionDetails: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  exceptionReason: {
    fontSize: 11,
    fontStyle: 'italic',
    color: colors.text.muted,
    marginTop: 2,
  },
  cancelLeaveBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
  },
  cancelLeaveText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#B91C1C',
  },
  emptyText: {
    fontSize: 12,
    color: colors.text.muted,
    textAlign: 'center',
    paddingVertical: 12,
  },
  errorBox: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },
  errorText: {
    fontSize: 12,
    color: colors.status.error,
  },
});
