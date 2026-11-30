import type { Language } from "./language.ts";

/** A language with the names the build derives from its id. */
export interface NamedLanguage {
  readonly language: Language;
  /** The prefix of its generated classes: `Toy` gives `ToyLanguage`, `ToyFileType`. */
  readonly className: string;
  /** Its name in file paths and TextMate scopes: lower case letters and digits. */
  readonly slug: string;
  /** What the IDE shows for it. */
  readonly displayName: string;
  /** Its extensions without the dot. */
  readonly extensions: readonly string[];
}

function classNameOf(id: string) {
  const words = id.split(/[^A-Za-z0-9]+/u).filter(word => word.length > 0);
  return words.map(word => `${word.charAt(0).toUpperCase()}${word.slice(1)}`).join("");
}

/**
 * Derives the class prefix and the slug of every language from its id.
 *
 * @param languages - The checked `languages` of the config.
 * @returns Each language with its names; throws when two ids give the same class prefix, since their generated
 *   classes would overwrite each other.
 */
export function nameLanguages(languages: readonly Language[]) {
  const named: NamedLanguage[] = languages.map(language => {
    const className = classNameOf(language.id);
    return {
      language,
      className,
      slug: className.toLowerCase(),
      displayName: language.displayName ?? language.id,
      extensions: language.fileExtensions.map(extension => extension.replace(/^\./u, ""))
    };
  });
  const bySlug = Map.groupBy(named, ({ slug }) => slug);
  const clash = [...bySlug.values()].find(group => group.length > 1);
  if (clash !== undefined) {
    const ids = clash.map(({ language }) => `"${language.id}"`).join(" and ");
    throw new Error(
      `languages: the ids ${ids} both give the generated classes the prefix ${clash[0]?.className ?? ""}; rename one of them`
    );
  }

  return named;
}
