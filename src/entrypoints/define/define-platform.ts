import type { LanguageModelToolOptions, ToolInputSchema } from "#src/pipeline/kinds/platform/language-model-tool.js";
import type { UriHandlerOptions } from "#src/pipeline/kinds/platform/uri-handler.js";

/**
 * The plugin's links, from `uri-handler.ts`: the IDE opens `jetbrains://<ide>/<plugin id>/<path>?<query>` (from a
 * browser, a terminal or another app) and `run` is given it as a `URL`, as VS Code's `window.registerUriHandler`
 * is given `vscode://<publisher>.<name>/...`. A throw shows its message to the user.
 *
 * @example
 * export const uriHandler = defineUriHandler({
 *   run(url) { if (url.pathname.endsWith("/open")) openTodo(url.searchParams.get("id")); }
 * });
 * @param options - What runs for each link.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/plugin-extension-points.html
 */
export function defineUriHandler(options: UriHandlerOptions) {
  return options;
}

/**
 * One tool the IDE's MCP server offers agents, from `<name>.language-model-tool.ts`, as VS Code's language model
 * tools: `description` tells the model what it does, `inputSchema` (a zod object, or a JSON Schema) is the one
 * schema of its arguments, and `run` is given them typed and checked. An object it returns reaches the agent as JSON.
 *
 * @example
 * export const languageModelTool = defineLanguageModelTool({
 *   description: "Counts the TODO comments of a file", inputSchema: z.object({ path: z.string() }),
 *   run: async ({ input }) => String((await readFile(input.path, "utf8")).split("TODO").length - 1) });
 * @param options - The tool's description, its input schema and what runs for a call.
 * @returns The options.
 * @see https://www.jetbrains.com/help/idea/mcp-server.html
 */
export function defineLanguageModelTool<const Schema extends ToolInputSchema>(
  options: LanguageModelToolOptions<Schema>
) {
  return options;
}
