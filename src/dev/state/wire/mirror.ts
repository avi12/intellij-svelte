import { z } from "zod";

import { jsonSchema } from "#src/messaging/json.js";
import type { ElementShape } from "#src/renderer/adopt.js";

// What the IDE holds, as far as it was told: its widgets, what each surface shows and the embeds in its editors. A run
// of the plugin that follows another reconciles into this instead of building it all again.

/** What the host holds for one widget. */
export interface Widget {
  readonly tag: string;
  /** Each value as JSON, so two can be compared. */
  readonly attributes: Map<string, string>;
  readonly events: Set<string>;
  children: readonly number[];
}

const placementSchema = z.object({
  path: z.string(),
  afterLine: z.number(),
  isSticky: z.boolean().optional(),
  isSelfScrolling: z.boolean().optional(),
  keepInViewFromLine: z.number().optional()
});

/** Where an embed sits, and how it behaves there. */
export type Placement = z.infer<typeof placementSchema>;

const embedSchema = z.object({
  /** The host's name for its surface. */
  surface: z.string(),
  placement: placementSchema
});

/** One embed the host shows. */
export type KeptEmbed = z.infer<typeof embedSchema>;

const widgetSchema = z.object({
  tag: z.string(),
  attributes: z.array(z.tuple([z.string(), z.string()])),
  events: z.array(z.string()),
  children: z.array(z.number())
});

const savedSchema = z.object({
  widgets: z.array(z.tuple([z.number(), widgetSchema])),
  roots: z.array(z.tuple([z.string(), z.number()])),
  embeds: z.array(z.tuple([z.number(), embedSchema])),
  reports: z.array(z.tuple([z.number(), z.array(z.tuple([z.string(), jsonSchema]))]))
});

/**
 * An empty record of what the host holds.
 *
 * @returns The widgets by host id, each surface's root, the embeds by their id, and what the host last reported of a
 *   widget (its size, its states), by event name.
 * @example
 *   const mirror = createMirror();
 */
export function createMirror() {
  return {
    widgets: new Map<number, Widget>(),
    roots: new Map<string, number>(),
    embeds: new Map<number, KeptEmbed>(),
    reports: new Map<number, Map<string, z.infer<typeof jsonSchema>>>()
  };
}

/** The record of what the host holds. */
export type HostMirror = ReturnType<typeof createMirror>;

/**
 * Writes the record down, for a process that takes over the host's widgets from this one.
 *
 * @example
 *   writeFileSync(file, serializeMirror(mirror));
 */
export function serializeMirror({ widgets, roots, embeds, reports }: HostMirror) {
  const saved: z.infer<typeof savedSchema> = {
    widgets: [...widgets].map(([id, { tag, attributes, events, children }]) => [
      id,
      {
        tag,
        attributes: [...attributes],
        events: [...events],
        children: [...children]
      }
    ]),
    roots: [...roots],
    embeds: [...embeds],
    reports: [...reports].map(([id, byName]) => [id, [...byName]])
  };
  return JSON.stringify(saved);
}

/**
 * Reads into `mirror` what `serializeMirror` wrote.
 *
 * @throws {Error} When the text is not such a record.
 * @example
 *   restoreMirror({ mirror, text: readFileSync(file, "utf8") });
 */
export function restoreMirror({ mirror, text }: { mirror: HostMirror; text: string }) {
  const { widgets, roots, embeds, reports } = savedSchema.parse(JSON.parse(text));
  for (const [id, { tag, attributes, events, children }] of widgets) {
    mirror.widgets.set(id, {
      tag,
      attributes: new Map(attributes),
      events: new Set(events),
      children
    });
  }

  for (const [surface, id] of roots) {
    mirror.roots.set(surface, id);
  }

  for (const [id, embed] of embeds) {
    mirror.embeds.set(id, embed);
  }

  for (const [id, byName] of reports) {
    mirror.reports.set(id, new Map(byName));
  }
}

/**
 * The widget `id` and all those under it, in the form the pairing of a redraw takes.
 *
 * @param options - The widgets, the id at the top, and what is added to every id in the result.
 * @returns The shape, or nothing when there is no such widget.
 * @example
 *   const shape = shapeOf({ widgets, id: root, offset: 0 });
 */
export function shapeOf({ widgets, id, offset }: { widgets: ReadonlyMap<number, Widget>; id: number; offset: number }) {
  const widget = widgets.get(id);
  if (!widget) {
    return undefined;
  }

  const shape: ElementShape = {
    id: id + offset,
    tag: widget.tag,
    attributes: widget.attributes,
    children: widget.children.flatMap(
      child =>
        shapeOf({
          widgets,
          id: child,
          offset
        }) ?? []
    )
  };
  return shape;
}

/** Every id in a shape, its own first. */
export function idsIn({ id, children }: ElementShape) {
  const ids: number[] = [id, ...children.flatMap(idsIn)];
  return ids;
}
