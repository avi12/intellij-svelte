// The team's rules as plain functions: no IDE here, so all of it is tested

const SUBJECT = /^(?<type>[a-z]+)(?:\((?<scope>[^)]+)\))?(?<breaking>!)?: \S/u;
const MAXIMUM_SUBJECT = 72;
const DEBUGGER = "debugger";
const LEFTOVER = /^[ \t]*debugger;?[ \t]*$|\b(?:it|test|describe)(?<only>\.only)\b/gmu;

export const COMMIT_TYPES = ["feat", "fix", "docs", "style", "refactor", "perf", "test", "build", "ci", "chore"];

/** The type of a Conventional Commit subject, with `!` for a breaking change; undefined for any other subject. */
export function typeOf(subject: string) {
  const groups = SUBJECT.exec(subject)?.groups;
  const type = groups?.["type"];
  const isKnown = type !== undefined && COMMIT_TYPES.includes(type);
  return isKnown ? `${type}${groups?.["breaking"] ?? ""}` : undefined;
}

/** Why a commit message should not go in, or null. */
export function messageProblem(message: string) {
  const [subject = ""] = message.split("\n");
  if (typeOf(subject) === undefined) {
    return `Start the message with a type, such as "fix: ..." (${COMMIT_TYPES.join(", ")})`;
  }

  return subject.length > MAXIMUM_SUBJECT ? `Keep the first line within ${MAXIMUM_SUBJECT} characters` : null;
}

/** Each `debugger` line and `.only` of a source text: the range to underline, and where removing it ends. */
export function leftoversIn(text: string) {
  return [...text.matchAll(LEFTOVER)].map(match => {
    const label = match.groups?.["only"] ?? DEBUGGER;
    const start = match.index + match[0].indexOf(label);
    const end = start + label.length;
    if (label !== DEBUGGER) {
      return {
        label,
        start,
        end,
        removeEnd: end
      };
    }

    // The whole line goes, its line break with it
    const lineEnd = match.index + match[0].length;
    return {
      label,
      start,
      end,
      removeEnd: text.startsWith("\n", lineEnd) ? lineEnd + 1 : lineEnd
    };
  });
}
