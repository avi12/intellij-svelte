import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import {
  filePatternsSchema,
  providerEntryModule,
  providerProperties
} from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import type { HighlighterStyle } from "#src/protocol/areas/editor/markers/decorations.js";
import type {
  LanguageDocument,
  LanguageImage,
  TextRange
} from "#src/protocol/areas/language/document/language-document.js";
import type { PreviewPlacement } from "#src/protocol/areas/language/insight/previews.js";

/** The type every preview without a `type` takes; unstyled unless `types` gives it a style. */
export const DEFAULT_PREVIEW_TYPE = "default";

/**
 * One thing drawn inside the editor: give `image`, `color` or `text` for an attachment beside `range`; with none of
 * them, only the type's styling and the hover show.
 */
export interface EditorPreview<TypeName extends string = string> {
  /** The text the preview belongs to, as offsets of the document's text; the hover covers it. */
  readonly range: TextRange;
  /** Which of the provider's `types` styles the range; `"default"` when not given. */
  readonly type?: TypeName | typeof DEFAULT_PREVIEW_TYPE | undefined;
  /** Where the attachment goes; `"before"` when not given. */
  readonly placement?: PreviewPlacement | undefined;
  /** A picture: `{ svg }`, `{ png }`, `{ dataUri }`, `{ glyph }` or `{ text, fontFamily }` (see `LanguageImage`). */
  readonly image?: LanguageImage | undefined;
  /** A colour, drawn as a square of it: `#rrggbb`, `#rrggbbaa`, a theme colour's name or `light-dark(a, b)`. */
  readonly color?: string | undefined;
  /** Characters, such as an emoji or a glyph of an icon font. */
  readonly text?: string | undefined;
  /** The font of `text`, which must be installed on the machine; the editor's font when not given. */
  readonly fontFamily?: string | undefined;
  /** Text, or HTML starting with `<html>`, shown while the pointer rests on the range or the attachment. */
  readonly hover?: string | undefined;
  /** This preview's own style, merged over its type's. */
  readonly renderOptions?: PreviewStyle | undefined;
}

/**
 * How a type of preview styles its range, as `addHighlighters` does: `background`, `gutterColor`, `stripeColor` (the
 * error stripe at the right edge), `gutterIcon`, `tooltip` and `layer`. Colours follow the theme as it switches.
 */
export type PreviewStyle = Omit<HighlighterStyle, "gutter">;

/** What `find` is given besides the document. */
export interface EditorPreviewsFind {
  /** Whether hovers are answered at all (`hasHover`); `find` may skip working them out when not. */
  readonly hasHover: boolean;
}

/** Drives the previews of one provider from the plugin's own code. */
export interface EditorPreviewsController<TypeName extends string = string> {
  /** The styles, by the names in `types` (and `"default"`). */
  readonly types: ReadonlyMap<TypeName | typeof DEFAULT_PREVIEW_TYPE, PreviewStyle>;
  /** Off clears every editor and stops drawing until it is on again. */
  enabled: boolean;
  /** Asks `find` again: for the document at this path, or every open one. */
  refresh(document?: Pick<LanguageDocument, "path">): void;
  /** Clears the previews of the document at this path, or of every one, until the next `refresh`. */
  clear(document?: Pick<LanguageDocument, "path">): void;
  /** What `find` answers for the document now, through the same filters as a drawing. */
  previewsOf(document: LanguageDocument): Promise<readonly EditorPreview<TypeName>[]>;
}

/** Calls the listener whenever something changes, and returns what stops it: a Svelte store's `subscribe` is one. */
export type PreviewsChangeEvent = (listener: () => void) => () => void;

/** What to draw inside the editors of some files, from `<name>.previews.ts`. */
export interface EditorPreviewsOptions<TypeName extends string = string> {
  /** Globs on the file name (`*.css`, `*.{ts,js}`): the files to draw in. */
  readonly filePatterns: readonly string[];
  /** The styles of the ranges, by name; `"default"` is unstyled unless given. */
  readonly types?: Readonly<Record<TypeName, PreviewStyle>> | undefined;
  /** The previews of a document. Asked again after an edit, and when `onDidChange` fires. */
  find(document: LanguageDocument, found: EditorPreviewsFind): MaybePromise<readonly EditorPreview<TypeName>[]>;
  /** Fires when `find` would answer differently for a reason of the plugin's own, such as `settings.subscribe`. */
  readonly onDidChange?: PreviewsChangeEvent | undefined;
  /** Whether the previews' hovers are shown; on when not given. */
  readonly hasHover?: boolean | undefined;
  /** Whether it starts drawing; on when not given. */
  readonly isEnabled?: boolean | undefined;
  /** Gets the controller, to refresh, clear or turn off the previews from actions and settings. */
  onPreviews?(controller: EditorPreviewsController<TypeName>): void;
}

/** What the build checks of a previews provider; the rest is TypeScript's to check. */
const previewsOptionsSchema = z.looseObject({
  filePatterns: filePatternsSchema,
  find: z.custom<EditorPreviewsOptions["find"]>(
    find => typeof find === "function",
    "find is the function that answers for a document: find(document) { return [] }"
  )
});

/** The host's activity that keeps the previews of every open editor current. */
export const PREVIEW_ACTIVITY_CLASS = hostClass("inlays.PreviewStartupActivity");

/** The key of `intellij-svelte.properties` the host reads the previews providers from. */
const PREVIEWS_PROPERTY = "previews";
const EXPORT_NAME = "previews";

/** `<name>.previews.ts`: pictures, colour squares, text, styled ranges and hovers drawn inside the editor. */
export const previewsKind = {
  kind: "previews",
  pattern: /^(?<name>[\w-]+)\.previews$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: previewsOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns } = await readOptions();
    return {
      name,
      file,
      filePatterns
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : element({
            name: "postStartupActivity",
            attributes: {
              implementation: PREVIEW_ACTIVITY_CLASS
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "previewsFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: PREVIEWS_PROPERTY,
      planned
    })
} satisfies EntrypointKindDefinition<typeof previewsOptionsSchema, PlannedProvider>;
