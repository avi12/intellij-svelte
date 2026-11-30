import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

const PACKAGE_FILE = fileURLToPath(new URL("../../package.json", import.meta.url));
const NAME_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;
const packageSchema = z.object({
  version: z.string(),
  devDependencies: z.object({
    "@types/node": z.string(),
    svelte: z.string(),
    vite: z.string()
  })
});

/** What a plugin that has not been written yet is called, from its folder name: `my-plugin` is `My Plugin`. */
function titleOf(name: string) {
  return name
    .split("-")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function json(value: unknown) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * The files of a new plugin, laid out as in vscode-svelte: a tool window in `entrypoints/`, the counter it shows in
 * `components/`, its text in `utils/` and its icon in `assets/`; the config that names the plugin, and what a project
 * needs to install and edit it.
 *
 * @param options - The folder name, which is also the plugin's name.
 * @returns The text of each file, by path inside the new folder.
 */
export function scaffold({ name }: { name: string }) {
  const parsed = z
    .string()
    .regex(NAME_PATTERN, "a plugin name is lower case words joined by hyphens, like my-plugin")
    .parse(name);
  const own = packageSchema.parse(JSON.parse(readFileSync(PACKAGE_FILE, "utf8")));
  const title = titleOf(parsed);
  const files: Record<string, string> = {
    "package.json": json({
      name: parsed,
      version: "0.0.1",
      private: true,
      type: "module",
      scripts: {
        dev: "intellij-svelte dev",
        build: "intellij-svelte build"
      },
      dependencies: {
        "intellij-svelte": `^${own.version}`,
        svelte: own.devDependencies.svelte,
        vite: own.devDependencies.vite
      },
      devDependencies: {
        "@types/node": own.devDependencies["@types/node"]
      }
    }),
    "tsconfig.json": json({
      compilerOptions: {
        target: "ESNext",
        module: "NodeNext",
        moduleResolution: "NodeNext",
        allowImportingTsExtensions: true,
        verbatimModuleSyntax: true,
        noEmit: true,
        strict: true,
        skipLibCheck: true,
        // `@/utils/click-text.ts` is read from the project folder, as the build reads it
        paths: {
          "@/*": ["./*"]
        },
        // `vite/client` types an import of a file of `assets/`
        types: ["node", "vite/client"]
      },
      include: ["intellij-svelte.config.ts", "entrypoints/**/*", "components/**/*", "utils/**/*"]
    }),
    ".gitignore": "node_modules/\n.intellij-svelte/\n",
    "svelte.config.js": `import { intellijDiagnostics } from "intellij-svelte/preprocess";

// Tells the editor and svelte-check that a rule in a <style> reaches the components of the file, not elements
const diagnostics = intellijDiagnostics();

export default {
  preprocess: [diagnostics.preprocess],
  compilerOptions: {
    warningFilter: diagnostics.warningFilter
  }
};
`,
    "intellij-svelte.config.ts": `import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "local.${parsed.replaceAll("-", "")}",
    name: "${title}",
    vendor: {
      name: "Your Name"
    },
    description: "${title}, written in Svelte with intellij-svelte"
  }
});
`,
    "assets/tool-window.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 13 13">
  <circle cx="6.5" cy="6.5" r="5" fill="none" stroke="#6e7781" stroke-width="1.5" />
  <circle cx="6.5" cy="6.5" r="1.5" fill="#6e7781" />
</svg>
`,
    "utils/click-text.ts": `/** What the tool window says about the clicks so far. */
export function clickText(count: number) {
  return \`Hello from Svelte: clicked \${count} times\`;
}
`,
    "components/Counter.svelte": `<script lang="ts">
  import { Button, Label } from "intellij-svelte/components";

  import { clickText } from "@/utils/click-text.ts";

  let count = $state(0);
</script>

<Label>{clickText(count)}</Label>
<Button onclick={() => count++}>Click me</Button>
`,
    [`entrypoints/${parsed}.toolwindow/index.svelte`]: `<script lang="ts" module>
  import { defineToolWindow, ToolWindowAnchor } from "intellij-svelte/entrypoints";

  export const toolWindow = defineToolWindow({
    title: "${title}",
    anchor: ToolWindowAnchor.RIGHT,
    icon: "assets/tool-window.svg"
  });
</script>

<script lang="ts">
  import { Panel } from "intellij-svelte/components";

  import Counter from "@/components/Counter.svelte";
</script>

<Panel class="hello">
  <Counter />
</Panel>

<style>
  .hello {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
  }
</style>
`
  };
  return files;
}

/**
 * Writes a new plugin into `<directory>/<name>`.
 *
 * @param options - The folder to create the plugin's folder in, and the plugin's name.
 * @returns The folder written; throws when it already exists.
 */
export function createProject({ directory, name }: { directory: string; name: string }) {
  const files = scaffold({ name });
  const target = path.resolve(directory, name);
  if (existsSync(target)) {
    throw new Error(`${target} already exists; pick another name or remove it`);
  }

  for (const [file, text] of Object.entries(files)) {
    const destination = path.join(target, file);
    mkdirSync(path.dirname(destination), { recursive: true });
    writeFileSync(destination, text);
  }

  return target;
}
