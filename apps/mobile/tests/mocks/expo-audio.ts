export const setAudioModeAsync = async () => {};
export const createAudioPlayer = () => ({ loop: false, play: () => {}, pause: () => {}, remove: () => {} });
export type AudioPlayer = ReturnType<typeof createAudioPlayer>;
