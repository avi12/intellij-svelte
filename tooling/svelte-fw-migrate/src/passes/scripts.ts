import { APP_PACKAGE } from "#migrate/table/frameworks.js";
import type { Migrations } from "#migrate/table/schema.js";

/** What may stand before and after a CLI call in a script */
const BEFORE = String.raw`(^|[\s;&|(])`;
const AFTER = String.raw`(?=$|[\s;&|)])`;

/** Escapes a name for a regular expression */
function escape(text: string) {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);
}

/** Renames the CLI verbs of one script command, every verb in one pass so renames never chain */
function renameVerbs({
  command,
  bin,
  verbs
}: {
  command: string;
  bin: string;
  verbs: Readonly<Record<string, string>>;
}) {
  const names = Object.keys(verbs);
  if (names.length === 0) {
    return command;
  }

  const call = new RegExp(`${BEFORE}(${escape(bin)}${String.raw`\s+`})(${names.map(escape).join("|")})${AFTER}`, "gu");
  return command.replaceAll(call, (match: string, before: string, head: string, verb: string) =>
    verb in verbs ? `${before}${head}${verbs[verb] ?? verb}` : match
  );
}

/**
 * Pass 8: renames CLI verbs in the app's package.json scripts (`intellij-svelte create` -> `intellij-svelte init`),
 * and the `cli.scripts` ones (`build` -> `zip`) only in the run that migrated the config; keeps the file's formatting
 * @example
 * const after = migrateScripts({ text, table, isConfigMigrated: true });
 * console.log(after);
 */
export function migrateScripts({
  text,
  table,
  isConfigMigrated
}: {
  text: string;
  table: Migrations;
  isConfigMigrated: boolean;
}) {
  const { scripts } = APP_PACKAGE.parse(JSON.parse(text));
  const verbs = {
    ...table.cli.commands,
    ...(isConfigMigrated ? table.cli.scripts : {})
  };
  let result = text;
  for (const command of Object.values(scripts ?? {})) {
    const renamed = renameVerbs({
      command,
      bin: table.cli.bin,
      verbs
    });
    if (renamed !== command) {
      result = result.replace(JSON.stringify(command), () => JSON.stringify(renamed));
    }
  }
  return result;
}
