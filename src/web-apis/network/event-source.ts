// The web's `EventSource`, over the proxy-aware fetch.

import { holdUntilStop } from "#src/ide/session.js";

import { createEventStreamParser } from "./event-stream.ts";
import type { ServerEvent } from "./event-stream.ts";
import { fetch } from "./fetch.ts";
import { EventSourceState } from "./ready-state.ts";

const DEFAULT_RETRY_MILLISECONDS = 3000;

type SourceHandler = ((event: Event) => void) | null;

/** What `new EventSource` takes. */
export interface EventSourceInit {
  withCredentials?: boolean;
}

/**
 * The web's `EventSource`: reconnects with `Last-Event-ID`, and closes when the plugin stops.
 *
 * @example
 *   const source = new EventSource("https://example.com/events");
 *   source.onmessage = ({ data }) => console.error(data);
 */
export class EventSource extends EventTarget {
  static readonly CONNECTING = EventSourceState.CONNECTING;
  static readonly OPEN = EventSourceState.OPEN;
  static readonly CLOSED = EventSourceState.CLOSED;
  readonly url: string;
  readonly withCredentials: boolean;
  readyState: EventSourceState = EventSourceState.CONNECTING;
  onopen: SourceHandler = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: SourceHandler = null;
  private readonly controller = new AbortController();
  private readonly letGo: () => void;
  private retry = DEFAULT_RETRY_MILLISECONDS;
  private lastEventId = "";
  private timer: NodeJS.Timeout | undefined;

  constructor(url: string | URL, { withCredentials = false }: EventSourceInit = {}) {
    super();
    this.url = new URL(url).href;
    this.withCredentials = withCredentials;
    this.letGo = holdUntilStop(() => this.close());
    void this.connect();
  }

  close() {
    this.letGo();
    this.readyState = EventSourceState.CLOSED;
    clearTimeout(this.timer);
    this.controller.abort();
  }

  private get isClosed() {
    return this.controller.signal.aborted;
  }

  private emit({ event, handler }: { event: Event; handler: SourceHandler }) {
    handler?.(event);
    this.dispatchEvent(event);
  }

  private fail({ isFatal }: { isFatal: boolean }) {
    if (this.isClosed) {
      return;
    }

    if (isFatal) {
      this.close();
    } else {
      this.readyState = EventSourceState.CONNECTING;
      this.timer = setTimeout(() => {
        void this.connect();
      }, this.retry);
    }

    this.emit({
      event: new Event("error"),
      handler: this.onerror
    });
  }

  private receive({ type, data, id }: ServerEvent) {
    this.lastEventId = id;
    const event = new MessageEvent(type, {
      data,
      lastEventId: id,
      origin: new URL(this.url).origin
    });
    if (type === "message") {
      this.onmessage?.(event);
    }

    this.dispatchEvent(event);
  }

  private async connect() {
    try {
      const response = await fetch(this.url, {
        headers: {
          accept: "text/event-stream",
          ...(this.lastEventId && {
            "last-event-id": this.lastEventId
          })
        },
        signal: this.controller.signal
      });
      const isStream = response.headers.get("content-type")?.startsWith("text/event-stream");
      if (!response.ok || !isStream || !response.body) {
        await response.body?.cancel();
        this.fail({ isFatal: true });
        return;
      }

      this.readyState = EventSourceState.OPEN;
      this.emit({
        event: new Event("open"),
        handler: this.onopen
      });
      const feed = createEventStreamParser({
        emit: event => this.receive(event),
        retry: milliseconds => (this.retry = milliseconds)
      });
      for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
        feed(chunk);
      }

      this.fail({ isFatal: false });
    } catch {
      this.fail({ isFatal: false });
    }
  }
}
