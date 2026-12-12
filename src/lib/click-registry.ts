/** How many answers' functions are kept; a click on anything older has nothing to run. */
const REMEMBERED = 200;

/** A function a click runs, given what the click was on. */
type ClickFunction<Click> = (click: Click) => unknown;

/**
 * Keeps the `onClick` functions of the app's answers, since a function cannot travel to the IDE: each is swapped
 * for a `clickId` the host sends back. An answer is kept under a key, and a new answer under the same key forgets
 * the old one's functions.
 *
 * @example
 *   const clicks = createClickRegistry<{ line: number }>();
 *   const sent = clicks.keep({ key: path, items: [{ text: "Run", onClick: ({ line }) => run(line) }] });
 *   await clicks.click({ clickId: "1", input: { line: 3 } });
 * @returns `track`, which starts a new answer under a key and hands back the function that keeps one of its
 *   functions; `keep`, which swaps each item's `onClick` for a `clickId`; `forget`; and `click`, which runs one.
 */
export function createClickRegistry<Click = undefined>() {
  const answers = new Map<string, string[]>();
  const functions = new Map<string, ClickFunction<Click>>();
  let next = 0;

  function forget(key: string) {
    for (const id of answers.get(key) ?? []) {
      functions.delete(id);
    }

    answers.delete(key);
  }

  function track(key: string) {
    forget(key);
    return (onClick: ClickFunction<Click>) => {
      next += 1;
      const clickId = String(next);
      functions.set(clickId, onClick);
      const ids = answers.get(key);
      if (ids !== undefined) {
        ids.push(clickId);
        return clickId;
      }

      answers.set(key, [clickId]);
      const [oldest] = answers.keys();
      const isOverFull = answers.size > REMEMBERED && oldest !== undefined && oldest !== key;
      if (isOverFull) {
        forget(oldest);
      }

      return clickId;
    };
  }

  return {
    track,
    forget,
    keep<Item extends { onClick?(click: Click): unknown }>({ key, items }: { key: string; items: readonly Item[] }) {
      const keepOne = track(key);
      return items.map(({ onClick, ...item }) =>
        onClick === undefined
          ? item
          : {
              ...item,
              clickId: keepOne(onClick)
            }
      );
    },
    async click({ clickId, input }: { clickId: string; input: Click }) {
      await functions.get(clickId)?.(input);
    }
  };
}
