import { defineJsonSchema } from "intellij-svelte/entrypoints";

// notes.config.json is validated, completed and documented from this schema
export const jsonSchema = defineJsonSchema({
  filePatterns: ["notes.config.json"],
  name: "Notes config",
  schema: {
    type: "object",
    properties: {
      folder: {
        type: "string",
        description: "The folder new notes go to"
      },
      wikiLinks: {
        type: "boolean",
        description: "Whether [[name]] links to the note called name",
        default: true
      }
    },
    required: ["folder"],
    additionalProperties: false
  }
});
