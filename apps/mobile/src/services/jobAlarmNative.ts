import { Vibration } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { createJobAlarm, type JobAlarm } from './jobAlarm';

let player: AudioPlayer | null = null;

/** Quiet the siren while the job is read aloud so the two don't talk over each other. */
export function duckAlarmSound(ducked: boolean) {
  if (player) player.volume = ducked ? 0.15 : 1;
}

/** Real device alarm: looping siren (plays even in silent mode) + repeating vibration. */
export function createNativeJobAlarm(): JobAlarm {
  return createJobAlarm({
    startVibration: () => Vibration.vibrate([0, 800, 400, 800, 400], true),
    stopVibration: () => Vibration.cancel(),
    startSound: () => {
      void setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true }).catch(() => {});
      player = createAudioPlayer(require('../../assets/sounds/job_alarm.wav'));
      player.loop = true;
      player.play();
    },
    stopSound: () => {
      try {
        player?.pause();
        player?.remove();
      } finally {
        player = null;
      }
    },
  });
}
