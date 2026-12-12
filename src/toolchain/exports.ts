import { z } from "zod";

import { Addon } from "#src/native-addon/platform.js";

/** A build step of the addon: JSON in, JSON out; it throws what stops the build. */
type Step = (input: string) => string;

/** The model of one IDE build, as the addon indexed it. Its answers are JSON, but for the typings' text. */
export interface NativeExtensionModel {
  planExtension: Step;
  renderTypings: () => string;
  planSample: Step;
  dummyAttributes: (point: string) => string;
}

/** A function the addon must export, named in the error when it is missing. */
function exportedFunction<Exported>(name: string) {
  return z.custom<Exported>(value => typeof value === "function", `${name} is not a function`);
}

const toolchainExportsSchema = z.looseObject({
  resolveIdeHome: exportedFunction<Step>("resolveIdeHome"),
  userPluginsFolder: exportedFunction<Step>("userPluginsFolder"),
  readProblems: exportedFunction<Step>("readProblems"),
  hotswapVmOptions: exportedFunction<Step>("hotswapVmOptions"),
  testIdeFolder: exportedFunction<Step>("testIdeFolder"),
  javaRelease: exportedFunction<Step>("javaRelease"),
  gradleJavaHome: exportedFunction<Step>("gradleJavaHome"),
  buildThemes: exportedFunction<Step>("buildThemes"),
  readI18n: exportedFunction<Step>("readI18n"),
  applyI18n: exportedFunction<Step>("applyI18n"),
  localizePluginXml: exportedFunction<Step>("localizePluginXml"),
  catalogProblems: exportedFunction<Step>("catalogProblems"),
  unusedMessages: exportedFunction<Step>("unusedMessages"),
  bundleValue: exportedFunction<Step>("bundleValue"),
  renderProperties: exportedFunction<Step>("renderProperties"),
  renderDeclarative: exportedFunction<Step>("renderDeclarative"),
  planResources: exportedFunction<Step>("planResources"),
  planDeclared: exportedFunction<Step>("planDeclared"),
  compileGrammar: exportedFunction<Step>("compileGrammar"),
  renderPluginXml: exportedFunction<Step>("renderPluginXml"),
  splitMode: exportedFunction<Step>("splitMode"),
  splitForDevelopment: exportedFunction<Step>("splitForDevelopment"),
  descriptorNames: exportedFunction<Step>("descriptorNames"),
  developmentDescriptor: exportedFunction<Step>("developmentDescriptor"),
  planPointDescriptors: exportedFunction<Step>("planPointDescriptors"),
  withPointDependencies: exportedFunction<Step>("withPointDependencies"),
  withOptionalDependencies: exportedFunction<Step>("withOptionalDependencies"),
  resourceDigests: exportedFunction<Step>("resourceDigests"),
  descriptorRoot: exportedFunction<Step>("descriptorRoot"),
  prepareKey: exportedFunction<Step>("prepareKey"),
  writeHostProject: exportedFunction<Step>("writeHostProject"),
  namespaceHost: exportedFunction<Step>("namespaceHost"),
  copyHostTemplate: exportedFunction<Step>("copyHostTemplate"),
  developmentProperties: exportedFunction<Step>("developmentProperties"),
  withPrelude: exportedFunction<(prelude: string | undefined, source: string) => string>("withPrelude"),
  ideBuild: exportedFunction<Step>("ideBuild"),
  cachedModelPath: exportedFunction<Step>("cachedModelPath"),
  modelDump: exportedFunction<Step>("modelDump"),
  modelCensus: exportedFunction<Step>("modelCensus"),
  writeBridgeTypings: exportedFunction<Step>("writeBridgeTypings"),
  ExtensionModel: exportedFunction<new (modelJson: string) => NativeExtensionModel>("ExtensionModel")
});

/** The exports of the toolchain addon. */
export type ToolchainExports = z.infer<typeof toolchainExportsSchema>;

/** Checks what the library exported; throws naming the file and what is missing. */
function parseToolchainExports({ exports, file }: { exports: unknown; file: string }) {
  const parsed = toolchainExportsSchema.safeParse(exports);
  if (!parsed.success) {
    const issues = parsed.error.issues.map(issue => issue.message).join("; ");
    throw new Error(`${file} is not the toolchain addon (${issues}): rebuild it with \`cargo build --release\``);
  }

  return parsed.data;
}

/** The addon the build runs, for the loader of `src/native-addon`. */
export const TOOLCHAIN_ADDON = {
  addon: Addon.TOOLCHAIN,
  parse: parseToolchainExports
};
