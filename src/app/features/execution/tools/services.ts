import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { ServicesOptions } from "#src/pipeline/kinds/execution/tools/services.js";
import { serviceItemsSchema, ServicesMessageType } from "#src/protocol/areas/execution/services.js";
import type { ServiceItem } from "#src/protocol/areas/execution/services.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";

function findItem({ items, id }: { items: readonly ServiceItem[]; id: string }) {
  const pending = [...items];
  for (let item = pending.shift(); item !== undefined; item = pending.shift()) {
    if (item.id === id) {
      return item;
    }

    pending.push(...(item.children ?? []));
  }

  return undefined;
}

/**
 * Answers the host's `serviceItems` with a group's items, and runs its `onOpen` for `serviceOpen` on the item asked
 * for again, so an item shown before an edit opens with the edited code.
 *
 * @example
 * runPlugin({ features: [servicesFeature({ servers: { title: "Servers", items: () => [{ id: "web", label: "Web" }] } })] });
 * @param providers - The services groups, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function servicesFeature(providers: Readonly<Record<string, Pick<ServicesOptions, "items" | "onOpen">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "services",
      providers
    });
    const stops = [
      link.onMessage(ServicesMessageType.SERVICE_ITEMS, async ({ data: { provider } }) => {
        await connected;
        return answer({
          provider,
          schema: serviceItemsSchema,
          fallback: [],
          async call({ items }) {
            return (await items()) ?? [];
          }
        });
      }),
      link.onMessage(ServicesMessageType.SERVICE_OPEN, async ({ data: { provider, id } }) => {
        await connected;
        await answer({
          provider,
          schema: nothingSchema,
          fallback: null,
          async call({ items, onOpen }) {
            const item = findItem({
              items: (await items()) ?? [],
              id
            });
            if (item !== undefined) {
              await onOpen?.(item);
            }

            return null;
          }
        });
      })
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  };
}
