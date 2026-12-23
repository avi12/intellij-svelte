// The keys of the `style` attribute, as the style engine writes them and the host reads them, one file per area of CSS.
// `bun run gen:wire` writes the engine's (`values/keys/wire.rs`) and the host's (`StyleKey.kt`) from these.

import { BACKGROUNDS_KEYS } from "./style-keys/backgrounds.ts";
import { BORDERS_KEYS } from "./style-keys/borders.ts";
import { EFFECTS_KEYS } from "./style-keys/effects.ts";
import { INTERACTION_KEYS } from "./style-keys/interaction.ts";
import { LAYOUT_KEYS } from "./style-keys/layout.ts";
import { MOTION_KEYS } from "./style-keys/motion.ts";
import { PICTURES_KEYS } from "./style-keys/pictures.ts";
import { PLACEMENT_KEYS } from "./style-keys/placement.ts";
import { TEXT_KEYS } from "./style-keys/text.ts";

/** The keys of the `style` attribute's object; `null` takes a key back out. */
export const WireKey = {
  ...LAYOUT_KEYS,
  ...PICTURES_KEYS,
  ...PLACEMENT_KEYS,
  ...BACKGROUNDS_KEYS,
  ...BORDERS_KEYS,
  ...EFFECTS_KEYS,
  ...TEXT_KEYS,
  ...MOTION_KEYS,
  ...INTERACTION_KEYS,
  /** The parts of a component, each with keys of its own. */
  PARTS: "parts"
} as const;
