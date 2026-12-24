import { CLASS_SYNTAX } from "./classes.ts";
import { EXPRESSION_SYNTAX } from "./expressions.ts";
import type { SyntaxFeature } from "./feature.ts";
import { MODULE_SYNTAX } from "./modules.ts";
import { REGEXP_SYNTAX } from "./regexps.ts";
import { RESOURCE_SYNTAX } from "./resources.ts";
import { STATEMENT_SYNTAX } from "./statements.ts";

/** Every finished syntax feature, by the group the page shows it in. */
export const SYNTAX: Readonly<Record<string, readonly SyntaxFeature[]>> = {
  Modules: MODULE_SYNTAX,
  Classes: CLASS_SYNTAX,
  "Explicit resource management": RESOURCE_SYNTAX,
  "Regular expressions": REGEXP_SYNTAX,
  "Operators, literals and patterns": EXPRESSION_SYNTAX,
  "Statements and functions": STATEMENT_SYNTAX
};
