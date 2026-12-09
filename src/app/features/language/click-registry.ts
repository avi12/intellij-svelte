/** How many answers' functions are kept; a click on anything older has nothing to run. */
const REMEMBERED = 200;

/**
 * Keeps the `onClick` functions of a provider's answers, since a function cannot travel to the IDE.
 *
 * @example
 *   const clicks = createClickRegistry();
 *   const sent = clicks.keep({ key: path, items: [{ text: "Run", onClick: run }] });
 *   await clicks.click("1");
 * @returns `keep`, which swaps each `onClick` for a `clickId`, and `click`, which runs one.
 */
export function createClickRegistry() {
  const answers = new Map<string, string[]>();
  const functions = new Map<string, () => unknown>();
  let next = 0;

  function forget(key: string) {
    for (const id of answers.get(key) ?? []) {
      functions.delete(id);
    }

    answers.delete(key);
  }

  return {
    keep<Item extends { onClick?(): unknown }>({ key, items }: { key: string; items: readonly Item[] }) {
      forget(key);
      const ids: string[] = [];
      const kept = items.map(({ onClick, ...item }) => {
        if (onClick === undefined) {
          return item;
        }

        next += 1;
        const clickId = String(next);
        ids.push(clickId);
        functions.set(clickId, onClick);
        return {
          ...item,
          clickId
        };
      });
      if (ids.length > 0) {
        answers.set(key, ids);
      }

      const [oldest] = answers.keys();
      const isOverFull = answers.size > REMEMBERED && oldest !== undefined;
      if (isOverFull) {
        forget(oldest);
      }

      return kept;
    },
    async click(clickId: string) {
      await functions.get(clickId)?.();
    }
  };
}
