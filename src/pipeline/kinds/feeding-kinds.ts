// The one list of the kinds whose one file is a provider of other kinds (`feeds`): the build plans their files as
// those kinds' providers, and `dev` swaps them in as those kinds' providers too

import { bindKind } from "./definition.ts";
import type { EntrypointKind } from "./definition.ts";
import { cssPropertiesKind } from "./language/insight/css-properties.ts";
import { valuesKind } from "./language/insight/values.ts";

/** Every feeding kind: its `kind`, the `exportName` its files write, and its `feeds`. */
export const FEEDING_KINDS: readonly EntrypointKind[] = [bindKind(valuesKind), bindKind(cssPropertiesKind)];
