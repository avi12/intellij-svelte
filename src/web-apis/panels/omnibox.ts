import { holdUntilStop } from "#src/ide/session.js";
import { createChromeEvent } from "#src/web-apis/events.js";

/** A suggestion for what the user typed: `content` is what `onInputEntered` gets when it is chosen. */
export interface SuggestResult {
  readonly content: string;
  /** The text shown; Chrome's `<match>`, `<dim>` and `<url>` markup is shown as plain text. */
  readonly description: string;
}

type Suggest = (suggestResults: readonly SuggestResult[]) => void;

const SUGGEST_TIMEOUT_MS = 2000;
const QUERY_PLACEHOLDER = "%s";
const ENTITIES: Readonly<Record<string, string>> = {
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&amp;": "&"
};

const started = createChromeEvent<[]>();
const changed = createChromeEvent<[text: string, suggest: Suggest]>();
const entered = createChromeEvent<[text: string]>();
const cancelled = createChromeEvent<[]>();
let defaultDescription: string | undefined;
let isInputActive = false;

function plainText(description: string) {
  return description
    .replaceAll(/<\/?(?:match|dim|url)>/gu, "")
    .replaceAll(/&(?:lt|gt|quot|apos|amp);/gu, entity => ENTITIES[entity] ?? entity);
}

/**
 * The first result of every search: `%s` in the description stands for what was typed.
 *
 * @example
 *   await omnibox.setDefaultSuggestion({ description: "Search the docs for %s" });
 */
async function setDefaultSuggestion({ description }: { readonly description: string }) {
  defaultDescription = description;
  holdUntilStop(() => {
    defaultDescription = undefined;
    isInputActive = false;
  });
}

function suggestionsOfListeners(text: string) {
  if (!changed.event.hasListeners()) {
    return Promise.resolve<readonly SuggestResult[]>([]);
  }

  return new Promise<readonly SuggestResult[]>(resolve => {
    const timer = setTimeout(resolve, SUGGEST_TIMEOUT_MS, []);
    changed.dispatch(text, suggestResults => {
      clearTimeout(timer);
      resolve(suggestResults);
    });
  });
}

/** What the omnibox adds to the results of one query of the plugin's search tab. */
export async function omniboxResults(text: string) {
  if (text === "") {
    return [];
  }

  if (!isInputActive) {
    isInputActive = true;
    started.dispatch();
  }

  const defaults =
    defaultDescription === undefined
      ? []
      : [
          {
            content: text,
            description: defaultDescription.replaceAll(QUERY_PLACEHOLDER, () => text)
          }
        ];
  const suggested = await suggestionsOfListeners(text);
  return [...defaults, ...suggested].map(({ content, description }) => ({
    label: plainText(description),
    content
  }));
}

/** The user chose a suggestion. */
export function routeOmniboxEntered(text: string) {
  isInputActive = false;
  entered.dispatch(text);
}

/** The search closed with no suggestion chosen. */
export function routeOmniboxCancelled() {
  isInputActive = false;
  cancelled.dispatch();
}

/**
 * `chrome.omnibox` as the second face of the plugin's Search Everywhere tab, which a `<name>.search.ts` entrypoint
 * declares (its `run` may be left out).
 *
 * @example
 *   omnibox.onInputChanged.addListener((text, suggest) => suggest([{ content: text, description: `Open ${text}` }]));
 *   omnibox.onInputEntered.addListener(content => open(`https://example.com/?q=${content}`));
 */
export const omnibox = {
  setDefaultSuggestion,
  onInputStarted: started.event,
  onInputChanged: changed.event,
  onInputEntered: entered.event,
  onInputCancelled: cancelled.event
} as const;
