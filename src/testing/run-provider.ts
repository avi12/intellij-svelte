import type { PluginFeature } from "#src/app/feature.js";
import { completionFeature } from "#src/app/features/language/completion/completion.js";
import { diagnosticsFeature } from "#src/app/features/language/diagnostics.js";
import { hoverFeature } from "#src/app/features/language/hover.js";
import { colorsFeature } from "#src/app/features/language/markers/colors.js";
import { gutterTextFeature } from "#src/app/features/language/markers/gutter-text.js";
import { inlaysFeature } from "#src/app/features/language/markers/inlays.js";
import { markersFeature } from "#src/app/features/language/markers/line-markers.js";
import { referencesFeature } from "#src/app/features/language/references.js";
import type { GetReturnType } from "#src/messaging/protocol-map.js";
import type { GutterTextOptions } from "#src/pipeline/kinds/editor/gutter-text.js";
import type { MarkersOptions } from "#src/pipeline/kinds/editor/line-markers.js";
import type { CompletionOptions } from "#src/pipeline/kinds/language/completion/completion.js";
import type { ColorsOptions } from "#src/pipeline/kinds/language/insight/colors.js";
import type { DiagnosticsOptions } from "#src/pipeline/kinds/language/insight/diagnostics.js";
import type { HoverOptions } from "#src/pipeline/kinds/language/insight/hover.js";
import type { InlayHintsOptions } from "#src/pipeline/kinds/language/insight/inlays.js";
import type { ReferencesOptions } from "#src/pipeline/kinds/language/insight/references.js";
import { GutterTextMessageType } from "#src/protocol/areas/editor/markers/gutter-text.js";
import { LineMarkersMessageType } from "#src/protocol/areas/editor/markers/line-markers.js";
import { CompletionMessageType } from "#src/protocol/areas/language/completion/completion.js";
import { ColorsMessageType } from "#src/protocol/areas/language/insight/colors.js";
import { DiagnosticsMessageType } from "#src/protocol/areas/language/insight/diagnostics.js";
import { HoverMessageType } from "#src/protocol/areas/language/insight/hover.js";
import { InlaysMessageType } from "#src/protocol/areas/language/insight/inlays.js";
import { ReferencesMessageType } from "#src/protocol/areas/language/insight/references.js";
import { SecretsMessageType } from "#src/protocol/areas/platform/secrets.js";
import type { IdeLink } from "#src/protocol/link.js";
import type { IdeProtocolMap } from "#src/protocol/protocol-map.js";

import { createFakeIde } from "./fake-ide.ts";
import type { FakeIdeAnswers } from "./fake-ide.ts";

const PROVIDER_NAME = "provider-under-test";
const DEFAULT_PATH = "/test/file.txt";
const DEFAULT_LANGUAGE = "text";
const DEFAULT_VERSION = 1;

/** A file for a provider to look at; only the text is required. */
export interface TestDocument {
  readonly text: string;
  /** The absolute path; `/test/file.txt` when left out. */
  readonly path?: string;
  /** The id of the IDE's language for the file; `text` when left out. */
  readonly languageId?: string;
  readonly version?: number;
  /** Where the caret or the pointer is, for completion and hover; the end of the text when left out. */
  readonly offset?: number;
}

interface ProviderOptionsByKind {
  diagnostics: DiagnosticsOptions;
  inlays: InlayHintsOptions;
  completion: CompletionOptions;
  hover: HoverOptions;
  references: ReferencesOptions;
  markers: MarkersOptions;
  "gutter-text": GutterTextOptions;
  colors: ColorsOptions;
}

type ProviderKind = keyof ProviderOptionsByKind;

/** The kind of provider, the provider (what its `define*` returned) and the document it is asked about. */
type ProviderRequest<Kind extends ProviderKind> = {
  [Each in Kind]: {
    readonly kind: Each;
    readonly provider: ProviderOptionsByKind[Each];
    readonly document: TestDocument;
    /** Answers for the host calls the provider makes, by message name; see `FakeIdeAnswers`. */
    readonly answers?: FakeIdeAnswers;
  };
}[Kind];

type Answer<Type extends keyof IdeProtocolMap> = GetReturnType<IdeProtocolMap[Type]>;

/** What the host sends for a document, and with the caret for a place in it. */
interface Question {
  readonly host: IdeLink;
  readonly document: {
    provider: string;
    path: string;
    languageId: string;
    text: string;
    version: number;
  };
  readonly position: {
    provider: string;
    path: string;
    languageId: string;
    text: string;
    version: number;
    offset: number;
  };
}

async function ask<Result>({
  feature,
  document,
  answers,
  question
}: {
  feature: PluginFeature;
  document: TestDocument;
  answers?: FakeIdeAnswers | undefined;
  question(asked: Question): Promise<Result>;
}) {
  const path = document.path ?? DEFAULT_PATH;
  const ide = await createFakeIde({
    features: [feature],
    documents: {
      [path]: document.text
    },
    answers: {
      [SecretsMessageType.READ_SECRET]: () => null,
      ...answers
    }
  });
  const asked = {
    provider: PROVIDER_NAME,
    path,
    languageId: document.languageId ?? DEFAULT_LANGUAGE,
    text: document.text,
    version: document.version ?? DEFAULT_VERSION
  };
  try {
    const result = await question({
      host: ide.host,
      document: asked,
      position: {
        ...asked,
        offset: document.offset ?? document.text.length
      }
    });
    const [missing] = ide.unanswered;
    if (missing !== undefined) {
      throw new Error(
        `the provider called the host's "${missing}" and the test gave no answer: pass answers: { ${missing}: () => ... }`
      );
    }

    return result;
  } finally {
    await ide.stop();
  }
}

/**
 * Asks a provider what the IDE would ask it, over the real message and schema, so a test sees what the host would:
 * defaults filled in, a wrong shape refused, a failing provider answered with nothing. Host calls the provider makes
 * are answered from `answers`; `readDocument` serves the document under test and `readSecret` finds nothing, and any
 * other call nobody answered makes this throw, naming the call.
 *
 * @example
 * const found = await runProvider({ kind: "diagnostics", provider: diagnostics, document: { text: "a TODO" } });
 * assert.equal(found[0]?.message, "A todo is left");
 * // a provider that reads the theme: answer the host call
 * await runProvider({ kind: "inlays", provider: inlays, document: { text: "" }, answers: { readThemeColors: () => colors } });
 * // a gutter provider: what a click on an icon runs is reached with clickGutter
 * const [marker] = await runProvider({ kind: "markers", provider: markers, document: { text: "# Title" } });
 *
 * @param request - The kind of provider, the provider (what its `define*` returned) and the document.
 * @returns What the host gets back for that kind.
 */
export function runProvider(
  request: ProviderRequest<"diagnostics">
): Promise<Answer<typeof DiagnosticsMessageType.DIAGNOSE>>;
export function runProvider(request: ProviderRequest<"inlays">): Promise<Answer<typeof InlaysMessageType.INLAYS>>;
export function runProvider(
  request: ProviderRequest<"completion">
): Promise<Answer<typeof CompletionMessageType.COMPLETE>>;
export function runProvider(request: ProviderRequest<"hover">): Promise<Answer<typeof HoverMessageType.HOVER>>;
export function runProvider(
  request: ProviderRequest<"references">
): Promise<Answer<typeof ReferencesMessageType.REFERENCES>>;
export function runProvider(
  request: ProviderRequest<"markers">
): Promise<Answer<typeof LineMarkersMessageType.LINE_MARKERS>>;
export function runProvider(
  request: ProviderRequest<"gutter-text">
): Promise<Answer<typeof GutterTextMessageType.GUTTER_TEXT>>;
export function runProvider(
  request: ProviderRequest<"colors">
): Promise<Answer<typeof ColorsMessageType.DOCUMENT_COLORS>>;
export function runProvider(request: ProviderRequest<ProviderKind>) {
  const { document } = request;
  switch (request.kind) {
    case "diagnostics":
      return ask({
        feature: diagnosticsFeature({ [PROVIDER_NAME]: request.provider }),
        document,
        answers: request.answers,
        question: ({ host, document: asked }) => host.sendMessage(DiagnosticsMessageType.DIAGNOSE, asked)
      });
    case "inlays":
      return ask({
        feature: inlaysFeature({ [PROVIDER_NAME]: request.provider }),
        document,
        answers: request.answers,
        question: ({ host, document: asked }) => host.sendMessage(InlaysMessageType.INLAYS, asked)
      });
    case "completion":
      return ask({
        feature: completionFeature({ [PROVIDER_NAME]: request.provider }),
        document,
        answers: request.answers,
        question: ({ host, position }) => host.sendMessage(CompletionMessageType.COMPLETE, position)
      });
    case "hover":
      return ask({
        feature: hoverFeature({ [PROVIDER_NAME]: request.provider }),
        document,
        answers: request.answers,
        question: ({ host, position }) => host.sendMessage(HoverMessageType.HOVER, position)
      });
    case "references":
      return ask({
        feature: referencesFeature({ [PROVIDER_NAME]: request.provider }),
        document,
        answers: request.answers,
        question: ({ host, document: asked }) => host.sendMessage(ReferencesMessageType.REFERENCES, asked)
      });
    case "markers":
      return ask({
        feature: markersFeature({ [PROVIDER_NAME]: request.provider }),
        document,
        answers: request.answers,
        question: ({ host, document: asked }) => host.sendMessage(LineMarkersMessageType.LINE_MARKERS, asked)
      });
    case "gutter-text":
      return ask({
        feature: gutterTextFeature({ [PROVIDER_NAME]: request.provider }),
        document,
        answers: request.answers,
        question: ({ host, document: asked }) => host.sendMessage(GutterTextMessageType.GUTTER_TEXT, asked)
      });
    case "colors":
      return ask({
        feature: colorsFeature({ [PROVIDER_NAME]: request.provider }),
        document,
        answers: request.answers,
        question: ({ host, document: asked }) => host.sendMessage(ColorsMessageType.DOCUMENT_COLORS, asked)
      });
  }
}
