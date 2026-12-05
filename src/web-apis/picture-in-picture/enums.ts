/** What the host reports of the floating window. */
export const PictureInPictureEventType = {
  MESSAGE: "message",
  RESIZE: "resize",
  CLOSED: "closed"
} as const;

/** One of the values of `PictureInPictureEventType`. */
export type PictureInPictureEventType = (typeof PictureInPictureEventType)[keyof typeof PictureInPictureEventType];
