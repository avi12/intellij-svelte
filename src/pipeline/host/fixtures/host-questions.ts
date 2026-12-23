// The questions the Kotlin host asks in one place each, and what a file that asks one by itself is found by.
import { withoutComments } from "./host-sources.ts";
import type { KotlinFile } from "./host-sources.ts";

/** One question, and the one place that asks the platform. */
export interface HostQuestion {
  readonly question: string;

  /** What asks the platform for the answer. */
  readonly pattern: RegExp;

  /** The files, or the folders, that may; none when nothing may. */
  readonly homes: readonly string[];

  /** The source folder of a build that may as well. */
  readonly sourceSet?: string;

  /** What to do in any other file. */
  readonly fix: string;
}

export const HOST_QUESTIONS: readonly HostQuestion[] = [
  {
    question: "Is there an index?",
    pattern:
      /\b(?:DumbService|smartReadAction\w*|waitForSmartMode|runReadActionInSmartMode|inSmartMode|IndexNotReadyException)\b/u,
    homes: ["capabilities/"],
    fix: "ask the project's capabilities for the index, and throw CapabilityUnavailableException for a call that lacked it"
  },
  {
    question: "Is there a browser?",
    pattern: /\bJBCefApp\b/u,
    homes: ["capabilities/"],
    sourceSet: "jcef",
    fix: "ask the project's capabilities for the browser"
  },
  {
    question: "Is there a terminal?",
    pattern: /\bTerminalToolWindow(?:Factory|Manager)\b|\bgetToolWindow\("Terminal"\)/u,
    homes: [],
    sourceSet: "terminal",
    fix: "ask the project's capabilities for the terminal"
  },
  {
    question: "Which project is this?",
    pattern:
      /(?<!^import .*)\.\s*openProjects\b|\b(?:lastFocusedFrame|guessProjectFor\w+|getProjectForComponent|getActiveProject|getOpenProjects)\b/mu,
    homes: ["projects/"],
    fix: "use projectOfCall for one project, or openProjects() for all of them"
  },
  {
    question: "Which product does it run in?",
    pattern: /\bPlatformUtils\b|\b(?:getP|\.p)roductCode\b|\.productCode\b|\b(?:fullP|p)roductName\b|\bversionName\b/u,
    homes: [],
    fix: "ask for what the code needs of the project (a capability, a point, a class), as every product may gain or lose it"
  },
  {
    question: "Does the platform call this without an index?",
    pattern: /\b(?:isD|D|PossiblyD)umbAware\b/u,
    homes: ["extensions/HostExtension.kt"],
    fix: "implement HostExtension, which carries every mark an IDE asks its extensions for"
  }
];

/** The files that ask a question anywhere but in its place. */
export function filesAsking({ asked, sources }: { asked: HostQuestion; sources: readonly KotlinFile[] }) {
  const { pattern, homes, sourceSet } = asked;
  return sources
    .filter(source => source.sourceSet !== sourceSet && !homes.some(home => source.file.startsWith(home)))
    .filter(({ kotlin }) => pattern.test(withoutComments(kotlin)))
    .map(({ file }) => file);
}
