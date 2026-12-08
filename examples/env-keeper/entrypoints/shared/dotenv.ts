// What a .env file says, as plain functions of its text: no IDE here, so all of it is tested

const ASSIGNMENT = /^(?:export +)?(?<key>[A-Za-z_]\w*) *=(?<value>.*)$/u;
const ENV_ACCESS = /process\.env\.(?<key>\w*)/gu;
const MASK = "••••••";

export const EXAMPLE_FILE = ".env.example";

export function entriesOf(text: string) {
  return text.split("\n").flatMap(line => {
    const groups = ASSIGNMENT.exec(line.trimEnd())?.groups;
    return groups
      ? [
          {
            key: groups["key"] ?? "",
            value: (groups["value"] ?? "").trim()
          }
        ]
      : [];
  });
}

/** The entries of the example that the file does not set. */
export function missingFrom({ text, example }: { text: string; example: string }) {
  const present = new Set(entriesOf(text).map(({ key }) => key));
  return entriesOf(example).filter(({ key }) => !present.has(key));
}

/** The edit that appends the missing entries, with the example's values as a start. */
export function appendMissing({ text, example }: { text: string; example: string }) {
  const lines = missingFrom({
    text,
    example
  }).map(({ key, value }) => `${key}=${value}\n`);
  const isOpenLine = text !== "" && !text.endsWith("\n");
  return {
    start: text.length,
    end: text.length,
    text: `${isOpenLine ? "\n" : ""}${lines.join("")}`
  };
}

export function shownValue({ value, isMasked }: { value: string; isMasked: boolean }) {
  const isHidden = isMasked && value !== "";
  return isHidden ? MASK : value;
}

/** The `process.env.NAME` around the offset, with the range of NAME. */
export function envAccessAt({ text, offset }: { text: string; offset: number }) {
  for (const match of text.matchAll(ENV_ACCESS)) {
    const key = match.groups?.["key"] ?? "";
    const end = match.index + match[0].length;
    const start = end - key.length;
    const isInside = offset >= start && offset <= end;
    if (isInside) {
      return {
        key,
        start,
        end
      };
    }
  }

  return null;
}
