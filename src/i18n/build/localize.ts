import type { Catalogs } from "#src/i18n/catalog.js";
import { localeChain } from "#src/i18n/locale.js";
import { bundleFile, bundleValue, renderProperties } from "./properties.ts";

const REFERENCE = /^__MSG_([\w@]+)__$/u;
const ANY_REFERENCE = /__MSG_([\w@]+)__/gu;
const TAG = /<(action|group|toolWindow|applicationConfigurable|projectConfigurable)\b([^>]*)>/gu;
const ATTRIBUTE = /\s([\w:-]+)="([^"]*)"/gu;
const XML_ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;"
};

function escapeXml(text: string) {
  return text.replaceAll(/[&<>"]/gu, char => XML_ESCAPES[char] ?? char);
}

/** The IDE's own key for what an action or a group shows, which the element cannot name itself: `action.<id>.text`. */
function derivedKey({ tag, id, attribute }: { tag: string; id: string; attribute: string }) {
  const isShown = (tag === "action" || tag === "group") && (attribute === "text" || attribute === "description");
  return isShown ? `${tag}.${id}.${attribute}` : undefined;
}

function defaultTextOf({ catalogs, defaultLocale, name }: { catalogs: Catalogs; defaultLocale: string; name: string }) {
  const entry = catalogs[defaultLocale]?.[name];
  if (entry === undefined) {
    throw new Error(`__MSG_${name}__ is not in _locales/${defaultLocale}/messages.json; add the message there`);
  }

  return bundleValue(entry);
}

function entryIn({ catalogs, chain, name }: { catalogs: Catalogs; chain: readonly string[]; name: string }) {
  return chain.map(item => catalogs[item]?.[name]).find(entry => entry !== undefined);
}

/**
 * Resolves the `__MSG_name__` references of a descriptor the way a Chrome manifest does, into the IDE's own mechanism:
 * an action's or a group's `text` and `description` move to the bundle under `action.<id>.text`, a tool window's id
 * becomes its default-locale title with the stripe key in the bundle, a settings page names its `key`, and any
 * other reference becomes the default locale's text.
 *
 * @param options - The descriptor, the catalogs, the default locale and the bundle name.
 * @returns The descriptor (with the `resource-bundle`), and each locale's `.properties` file.
 */
export function localizePluginXml({
  xml,
  catalogs,
  defaultLocale,
  bundle
}: {
  xml: string;
  catalogs: Catalogs;
  defaultLocale: string;
  bundle: string;
}) {
  const derived = new Map<string, string>();
  function defaultText(name: string) {
    return defaultTextOf({
      catalogs,
      defaultLocale,
      name
    });
  }

  const rewritten = xml.replaceAll(TAG, (tagText, tag: string, attributes: string) => {
    const found = [...attributes.matchAll(ATTRIBUTE)];
    const id = found.find(([, name]) => name === "id")?.[2] ?? "";
    let next = tagText;
    for (const [attributeText, attribute = "", rawValue = ""] of found) {
      const name = REFERENCE.exec(rawValue)?.[1];
      if (name === undefined) {
        continue;
      }

      const key = derivedKey({
        tag,
        id,
        attribute
      });
      if (key !== undefined) {
        defaultText(name);
        derived.set(key, name);
        next = next.replace(attributeText, "");
      } else if (tag === "toolWindow" && attribute === "id") {
        const title = defaultText(name);
        derived.set(`toolwindow.stripe.${title.replaceAll(" ", "_")}`, name);
        next = next.replace(attributeText, ` id="${escapeXml(title)}"`);
      } else if (attribute === "displayName") {
        defaultText(name);
        next = next.replace(attributeText, ` key="${name}"`);
      }
    }

    return next;
  });
  const resolved = rewritten.replaceAll(ANY_REFERENCE, (_token, name: string) => escapeXml(defaultText(name)));
  const withBundle = resolved.includes("<resource-bundle>")
    ? resolved
    : resolved.replace(/(<idea-plugin\b[^>]*>)/u, `$1\n  <resource-bundle>${bundle}</resource-bundle>`);
  const files = Object.keys(catalogs).map(locale => {
    const chain = localeChain({
      locale,
      defaultLocale
    });
    const lines: Record<string, string> = {};
    const names = new Set([...Object.keys(catalogs[defaultLocale] ?? {}), ...derived.values()]);
    for (const name of names) {
      const entry = entryIn({
        catalogs,
        chain,
        name
      });
      if (entry !== undefined) {
        lines[name] = bundleValue(entry);
      }
    }

    for (const [key, name] of derived) {
      const entry = entryIn({
        catalogs,
        chain,
        name
      });
      if (entry !== undefined) {
        lines[key] = bundleValue(entry);
      }
    }

    return {
      to: bundleFile({
        bundle,
        locale,
        isDefault: locale === defaultLocale
      }),
      text: renderProperties(lines)
    };
  });
  return {
    xml: withBundle,
    files
  };
}
