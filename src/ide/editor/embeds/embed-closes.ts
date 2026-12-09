const handlers = new Map<string, () => void>();

/** Keeps what to run when the IDE closes an embed's surface by itself. */
export function trackEmbedClose({ surface, onClose }: { surface: string; onClose: () => void }) {
  handlers.set(surface, onClose);
}

/** Forgets the handler of an embed. */
export function untrackEmbedClose(surface: string) {
  handlers.delete(surface);
}

/** Tells an embed its surface closed; every closed surface comes here, and one with no handler is ignored. */
export function routeEmbedClose(surface: string) {
  const onClose = handlers.get(surface);
  handlers.delete(surface);
  onClose?.();
}
