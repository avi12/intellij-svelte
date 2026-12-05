// The `text/event-stream` format, one line at a time.

/** One event a stream sent. */
export interface ServerEvent {
  type: string;
  data: string;
  id: string;
}

/**
 * Makes the parser of one stream: feed it text as it arrives; it calls `emit` for every complete event and `retry`
 * when the server names a reconnection delay.
 */
export function createEventStreamParser({
  emit,
  retry
}: {
  emit: (event: ServerEvent) => void;
  retry: (milliseconds: number) => void;
}) {
  let buffered = "";
  let type = "";
  let data: string[] = [];
  let id = "";

  function line(text: string) {
    if (!text) {
      if (data.length > 0) {
        emit({
          type: type || "message",
          data: data.join("\n"),
          id
        });
      }

      type = "";
      data = [];
      return;
    }

    const colon = text.indexOf(":");
    const field = colon < 0 ? text : text.slice(0, colon);
    const value = colon < 0 ? "" : text.slice(colon + 1).replace(/^ /u, "");
    if (field === "data") {
      data.push(value);
    } else if (field === "event") {
      type = value;
    } else if (field === "id") {
      id = value;
    } else if (field === "retry" && /^\d+$/u.test(value)) {
      retry(Number(value));
    }
  }

  return (chunk: string) => {
    buffered += chunk;
    // A trailing carriage return may be the first half of a CRLF
    const isSplit = buffered.endsWith("\r");
    const lines = (isSplit ? buffered.slice(0, -1) : buffered).split(/\r\n|\r|\n/u);
    buffered = `${lines.pop() ?? ""}${isSplit ? "\r" : ""}`;
    for (const text of lines) {
      line(text);
    }
  };
}
