let nextId = 0;

/** A number for one speaker or microphone line, unique for the life of the app; both ends name the line by it. */
export function nextAudioId() {
  const audioId = nextId;
  nextId += 1;
  return audioId;
}
