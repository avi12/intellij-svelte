// Which parts of the package are for plugin authors and which are framework plumbing. A subpath of package.json
// that is in neither list stops the generator, so a new one is placed on purpose.

/** The subpaths a plugin author imports, in the order API.md lists them; a name in several is documented in the first. */
export const PUBLIC_ENTRIES = [
  "./entrypoints",
  "./components",
  "./ide",
  "./enums",
  "./terminal",
  "./settings",
  "./web-apis",
  "./web-apis/devices",
  "./web-apis/gpu",
  "./bridge",
  "./audio",
  "./language",
  "./doc-links",
  "./i18n",
  "./messaging",
  "./extensions",
  "./css",
  "./css/previews",
  "./testing",
  "./vite",
  "./preprocess",
  "./pages",
  "./grammar"
] as const;

/** The subpaths only the generated entry module and the framework itself import. */
export const INTERNAL_ENTRIES = [".", "./dev", "./native-addon", "./web-apis/storage"] as const;

/** Plumbing exported beside public names: what the build's generated code or the framework calls. */
export const INTERNAL_NAMES: Readonly<Record<string, readonly string[]>> = {
  "./language": [
    "completionFeature",
    "inlineCompletionFeature",
    "typingFeature",
    "iconProviderFeature",
    "diagnosticsFeature",
    "intentionsFeature",
    "hoverFeature",
    "inlaysFeature",
    "referencesFeature"
  ],
  "./extensions": ["extensionsFeature", "ExtensionBinding"],
  "./web-apis": ["installWebApis"],
  "./i18n": [
    "catalogSchema",
    "parseCatalog",
    "formatMessage",
    "localeChain",
    "normalizeLocale",
    "bidiOf",
    "BidiDirection",
    "setUILanguage"
  ],
  "./messaging": ["requestFrameSchema", "responseFrameSchema", "ResponseFrame"],
  "./testing": ["NAMED_TAGS"]
};

/** The generated classes of the IDE: one table for all of them. */
export const BRIDGE_TYPES_ENTRY = "./bridge/types";
