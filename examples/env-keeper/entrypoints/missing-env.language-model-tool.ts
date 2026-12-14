import { readFile } from "node:fs/promises";
import path from "node:path";

import { defineLanguageModelTool } from "intellij-svelte/entrypoints";
import { readProjectInfo } from "intellij-svelte/ide";
import { z } from "zod";

import { missingFrom } from "./shared/dotenv.ts";
import { readExampleBeside } from "./shared/example-file.ts";

// An agent connected to the IDE's MCP server asks which variables a .env file still lacks; zod types `input`
export const languageModelTool = defineLanguageModelTool({
  title: "Missing env variables",
  description: "Lists the variables the project's .env.example documents that an env file does not set yet",
  inputSchema: z.object({
    file: z.string().default(".env").describe("The env file, relative to the project folder")
  }),
  async run({ input }) {
    const { basePath } = await readProjectInfo();
    if (basePath === null) {
      throw new Error("The project has no folder");
    }

    const envPath = path.join(basePath, input.file);
    const example = await readExampleBeside(envPath);
    if (example === null) {
      return `No .env.example sits beside ${input.file}`;
    }

    const text = await readFile(envPath, "utf8").catch(() => "");
    return {
      file: input.file,
      missing: missingFrom({
        text,
        example
      }).map(({ key }) => key)
    };
  }
});
