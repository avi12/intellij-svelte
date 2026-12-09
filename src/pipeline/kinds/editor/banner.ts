import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import {
  filePatternsSchema,
  providerEntryModule,
  providerProperties,
  runSchema
} from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import type { BannerStatus } from "#src/protocol/areas/editor/markers/banner.js";
import type { IconSource, LanguageDocument } from "#src/protocol/areas/language/document/language-document.js";

/** A link at the end of a banner: its text, and what a click does. */
export interface BannerAction {
  readonly title: string;
  onClick(): MaybePromise<unknown>;
}

/** The strip above a file's editor. */
export interface Banner {
  readonly message: string;

  /** The colour and icon; `info` when left out. */
  readonly status?: BannerStatus;
  readonly icon?: IconSource;
  readonly actions?: readonly BannerAction[];

  /** Shows a close button; a closed banner stays closed until the IDE restarts or its message changes. */
  readonly isDismissible?: boolean;
}

type BannerRun = (document: LanguageDocument) => MaybePromise<Banner | null | undefined>;

/** What a banner entrypoint says about itself: the files it shows over, and the banner of one. */
const bannerOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  run: runSchema<BannerRun>()
});

/** The options of a banner provider as an entrypoint writes them. */
export type BannerOptions = z.input<typeof bannerOptionsSchema>;

/** The host's editor notification provider, which asks every provider that covers the file. */
export const BANNER_PROVIDER_CLASS = hostClass("banners.HostBannerProvider");

/** The key of `intellij-svelte.properties` the host reads the banner providers from. */
export const BANNER_PROPERTY = "banner";
const EXPORT_NAME = "banner";

/** `<name>.banner.ts`: a message with actions above the editor of a file. */
export const bannerKind = {
  kind: "banner",
  pattern: /^(?<name>[\w-]+)\.banner$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: bannerOptionsSchema,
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
            name: "editorNotificationProvider",
            attributes: {
              implementation: BANNER_PROVIDER_CLASS
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "bannerFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: BANNER_PROPERTY,
      planned
    })
} satisfies EntrypointKindDefinition<typeof bannerOptionsSchema, PlannedProvider>;
