/** Le module natif n'existe pas sous Jest, et un son ne s'y vérifie pas. */
export const setAudioModeAsync = jest.fn(async () => undefined);

export const useAudioPlayer = jest.fn(() => ({
  play: jest.fn(),
  seekTo: jest.fn(async () => undefined),
}));
