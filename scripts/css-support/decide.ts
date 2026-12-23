import { cssProperties, declarationProblem } from "#src/css/catalog.js";
import { runtimeAddon, stylesheetCheckSchema } from "#src/native-addon/index.js";

import { areaOf } from "./areas.ts";
import type { AreaName } from "./areas.ts";
import type { Claims, Never, Works } from "./claim.ts";
import { BOXES_CLAIMS } from "./claims/boxes.ts";
import { CASCADE_CLAIMS } from "./claims/cascade.ts";
import { INTERACTION_CLAIMS } from "./claims/interaction.ts";
import { LAYOUT_CLAIMS } from "./claims/layout.ts";
import { MOTION_CLAIMS } from "./claims/motion.ts";
import { PLACEMENT_CLAIMS } from "./claims/placement.ts";
import { TEXT_CLAIMS } from "./claims/text.ts";
import { VALUES_CLAIMS } from "./claims/values.ts";
import type { CssFeature } from "./features.ts";

// Whether a feature works is asked of the engine, never written down: a property and its keywords by their key, the rest
// by the stylesheet its claim gives. What does not work needs a reason, and the engine must say so too.

const PROPERTY_KEY = /^css\.properties\.(?<property>[^.]+)(?:\.(?<value>[a-zA-Z][\w-]*))?$/u;
const CANNOT_WORK = /cannot work here: (?<reason>.*)$/u;
const BELOW = ".*";

/** What is known of a feature. */
export const Status = {
  WORKS: "works",
  NEVER: "never",
  UNDECIDED: "undecided",
  /** The claim is not what the engine does. */
  WRONG: "wrong"
} as const;

/** A feature, whose it is, and what the engine makes of it. */
export interface Decision extends CssFeature {
  readonly area: AreaName;
  readonly status: (typeof Status)[keyof typeof Status];
  /** Why it cannot work, what the engine said against the claim, or nothing. */
  readonly detail: string;
}

const known: ReadonlySet<string> = new Set(cssProperties().map(({ name }) => name));

const CLAIMS: Readonly<Record<AreaName, Claims>> = {
  boxes: BOXES_CLAIMS,
  cascade: CASCADE_CLAIMS,
  interaction: INTERACTION_CLAIMS,
  layout: LAYOUT_CLAIMS,
  motion: MOTION_CLAIMS,
  placement: PLACEMENT_CLAIMS,
  text: TEXT_CLAIMS,
  values: VALUES_CLAIMS
};

function claimOf({ claims, key }: { claims: Claims; key: string }) {
  const own = claims[key];
  if (own) {
    return own;
  }

  const parts = key.split(".");
  const above = parts.map((_, index) => `${parts.slice(0, index + 1).join(".")}${BELOW}`).toReversed();
  return above.map(name => claims[name]).find(claim => claim !== undefined);
}

function problemsOf(css: string) {
  const { warnings, errors } = stylesheetCheckSchema.parse(
    runtimeAddon().checkStylesheet({
      file: "support.css",
      css,
      isScoped: false
    })
  );
  return [...warnings, ...errors];
}

function isNever(claim: Works | Never): claim is Never {
  return "reason" in claim;
}

function byClaim(claim: Works | Never) {
  const problems = claim.css === undefined ? [] : problemsOf(claim.css);
  if (!isNever(claim)) {
    return {
      status: problems.length === 0 ? Status.WORKS : Status.WRONG,
      detail: problems.join(" ")
    };
  }

  const isSilent = claim.css !== undefined && problems.length === 0;
  return {
    status: isSilent ? Status.WRONG : Status.NEVER,
    detail: isSilent ? "claimed impossible, and the engine takes it without a warning" : claim.reason
  };
}

function reasonAgainst(property: string) {
  const problem = declarationProblem({
    property,
    value: "initial"
  });
  return CANNOT_WORK.exec(problem ?? "")?.groups?.["reason"];
}

function byKey(key: string) {
  const { property, value } = PROPERTY_KEY.exec(key)?.groups ?? {};
  if (property === undefined) {
    return {
      status: Status.UNDECIDED,
      detail: "needs a claim"
    };
  }

  const reason = reasonAgainst(property);
  if (reason !== undefined) {
    return {
      status: Status.NEVER,
      detail: reason
    };
  }

  if (value === undefined) {
    return {
      status: known.has(property) ? Status.WORKS : Status.UNDECIDED,
      detail: known.has(property) ? "" : "the engine does not know the property"
    };
  }

  const problem = declarationProblem({
    property,
    value
  });
  return {
    status: problem ? Status.UNDECIDED : Status.WORKS,
    detail: problem ?? ""
  };
}

/**
 * What the engine makes of a feature.
 *
 * @example
 *   const undecided = cssFeatures().map(decide).filter(({ status }) => status === Status.UNDECIDED);
 */
export function decide(feature: CssFeature) {
  const area = areaOf(feature.key);
  const claim = claimOf({
    claims: CLAIMS[area],
    key: feature.key
  });
  const verdict = claim ? byClaim(claim) : byKey(feature.key);
  return {
    ...feature,
    area,
    ...verdict
  };
}

/**
 * The claims about features no browser has, or that are named wrong: each must be taken out.
 *
 * @example
 *   assert.deepEqual(staleClaims(cssFeatures()), []);
 */
export function staleClaims(features: readonly CssFeature[]) {
  const keys = features.map(({ key }) => key);
  return Object.values(CLAIMS)
    .flatMap(claims => Object.keys(claims))
    .filter(name =>
      name.endsWith(BELOW)
        ? !keys.some(key => key.startsWith(name.slice(0, -1)) || key === name.slice(0, -BELOW.length))
        : !keys.includes(name)
    );
}
