import { BOX_ROLES } from "./boxes.ts";
import { COUNTER_ROLES } from "./counters.ts";
import { LAYOUT_ROLES } from "./layout.ts";
import { LEGACY_ROLES } from "./legacy.ts";
import { MOTION_ROLES } from "./motion.ts";
import { POSITION_ROLES } from "./positions.ts";
import { TEXT_ROLES } from "./text.ts";

// The sentences on keywords that neither the browser data nor MDN words, by the family of properties they are true of.

const ROLE_GROUPS = [
  ...LEGACY_ROLES,
  ...BOX_ROLES,
  ...LAYOUT_ROLES,
  ...POSITION_ROLES,
  ...TEXT_ROLES,
  ...COUNTER_ROLES,
  ...MOTION_ROLES
];

/** The description a group gives [keyword] of [property]; undefined when no group names both. */
export function roleOf({ property, keyword }: { property: string; keyword: string }) {
  return ROLE_GROUPS.find(group => group.properties.test(property) && Object.hasOwn(group.words, keyword))?.words[
    keyword
  ];
}
