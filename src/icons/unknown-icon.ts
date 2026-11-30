const warned = new Set<string>();
const SUGGESTIONS = 3;

/**
 * Names the icons a mistyped icon name is closest to: those of the same last part, else of the same group.
 *
 * @param options - The name that matched nothing and the names that exist.
 * @returns Up to three names.
 */
export function suggestIcons({ name, names }: { name: string; names: readonly string[] }) {
  const parts = name.split(".");
  const last = parts.at(-1)?.toLowerCase() ?? "";
  const group = parts.slice(0, -1).join(".").toLowerCase();
  const sameLast = names.filter(candidate => candidate.toLowerCase().endsWith(`.${last}`));
  const sameGroup = names.filter(candidate => group !== "" && candidate.toLowerCase().startsWith(`${group}.`));
  const similar = names.filter(candidate => last.length > 2 && candidate.toLowerCase().includes(last));
  return [...new Set([...sameLast, ...similar, ...sameGroup])].slice(0, SUGGESTIONS);
}

/**
 * Warns once, naming the fix, when an icon name is not one of the IDE's. The list is loaded on first use, so a plugin
 * that never mistypes pays nothing for it.
 *
 * @param name - The icon name a component was given.
 */
export async function warnIfUnknownIcon(name: string) {
  if (warned.has(name)) {
    return;
  }

  warned.add(name);
  const generated = await import("./generated/icon-names.ts");
  const names: readonly string[] = generated.ICON_NAMES;
  if (names.includes(name)) {
    return;
  }

  const suggestions = suggestIcons({
    name,
    names
  });
  const hint =
    suggestions.length > 0
      ? `did you mean ${suggestions.map(each => `"${each}"`).join(", ")}?`
      : 'names look like "AllIcons.Actions.Copy"';
  console.warn(`Unknown icon "${name}": ${hint}`);
}
