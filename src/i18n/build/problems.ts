import type { Catalog, Catalogs } from "#src/i18n/catalog.js";

const SLOT = /\$(\d)/gu;

function slotsOf(entry: Catalog[string]) {
  const contents = [entry.message, ...Object.values(entry.placeholders ?? {}).map(({ content }) => content)];
  const digits = contents.flatMap(text => [...text.matchAll(SLOT)].map(([, digit]) => digit ?? ""));
  return new Set(digits);
}

function hasSlotsBeyond({ entry, base }: { entry: Catalog[string]; base: Catalog[string] }) {
  const allowed = slotsOf(base);
  return [...slotsOf(entry)].some(slot => !allowed.has(slot));
}

/**
 * What is wrong between the catalogs: a message the default locale has and another does not, one only another has, and one
 * that uses a `$1..$9` slot the default's does not (a language may leave one out: Hebrew's singular needs no number). A plugin's own test runs this.
 *
 * @param options - The catalogs and the default locale.
 * @returns One line per problem, naming the locale and the message; empty when they agree.
 */
export function catalogProblems({ catalogs, defaultLocale }: { catalogs: Catalogs; defaultLocale: string }) {
  const base = catalogs[defaultLocale] ?? {};
  return Object.entries(catalogs)
    .filter(([locale]) => locale !== defaultLocale)
    .flatMap(([locale, catalog]) => [
      ...Object.keys(base)
        .filter(name => !(name in catalog))
        .map(name => `${locale}: missing "${name}", which ${defaultLocale} has`),
      ...Object.keys(catalog)
        .filter(name => !(name in base))
        .map(name => `${locale}: "${name}" is not in ${defaultLocale}, the default locale`),
      ...Object.entries(catalog)
        .filter(([name, entry]) => base[name] !== undefined && hasSlotsBeyond({
           entry,
           base: base[name] 
        }))
        .map(([name]) => `${locale}: "${name}" uses $n slots that ${defaultLocale} does not`)
    ]);
}

/**
 * The names no source uses, for an "unused key" test.
 *
 * @param options - The default catalog and the text of the sources and manifest files that may name a message.
 * @returns The names that appear nowhere as a quoted name or `__MSG_name__`.
 */
export function unusedMessages({ catalog, sources }: { catalog: Catalog; sources: readonly string[] }) {
  const text = sources.join("\n");
  return Object.keys(catalog).filter(
    name => !text.includes(`"${name}"`) && !text.includes(`'${name}'`) && !text.includes(`__MSG_${name}__`)
  );
}
