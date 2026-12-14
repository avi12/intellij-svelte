import type { Component } from "svelte";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { followDocument } from "#src/ide/editor/documents/document-follower.js";
import { trackEmbedClose } from "#src/ide/editor/embeds/embed-closes.js";
import { createReactiveProps } from "#src/ide/editor/embeds/embed-props.js";
import type { EditorProps } from "#src/pipeline/kinds/views/editor.js";
import { customEditorOf } from "#src/protocol/areas/editor/custom-editors.js";
import { CustomEditorsMessageType } from "#src/protocol/areas/editor/custom-editors.js";

/** One open tab: the file it shows, and what follows that file's document once the component is mounted. */
interface Tab {
  path: string;
  follower?: Awaited<ReturnType<typeof followDocument>>;
}

/** The open tabs of each running plugin, kept while `dev` replaces this feature, so they go on following their files. */
const running = new WeakMap<PluginFeatureContext["host"], Map<string, Tab>>();

/**
 * Makes each tab of a custom editor a surface the host may open: the component mounts with the file's document as its
 * `document` prop, which follows every change of the text and a rename of the file.
 *
 * @param editors - The component of each editor, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 * @example
 * runPlugin({ features: [customEditorsFeature({ csv: Table })] });
 */
export function customEditorsFeature(editors: Readonly<Record<string, Component<EditorProps>>>) {
  return ({ link, host, surfaceResolvers }: PluginFeatureContext) => {
    const tabs = running.get(host) ?? new Map<string, Tab>();
    running.set(host, tabs);

    const stopListening = link.onMessage(CustomEditorsMessageType.CUSTOM_EDITOR_FILE, ({ data: { surface, path } }) => {
      const tab = tabs.get(surface);
      if (!tab) {
        tabs.set(surface, { path });
        return;
      }

      tab.path = path;
      tab.follower?.moveTo(path);
    });

    async function open({ surface, component }: { surface: string; component: Component<EditorProps> }) {
      const tab = tabs.get(surface);
      if (!tab) {
        throw new Error(`the host named no file for the editor tab "${surface}": build the plugin again`);
      }

      const { props, update } = createReactiveProps<EditorProps>({});
      tab.follower?.stop();
      const follower = await followDocument({
        path: tab.path,
        show: document => update({ document })
      });
      tab.follower = follower;
      // A rename that arrived during the first read
      follower.moveTo(tab.path);
      trackEmbedClose({
        surface,
        onClose() {
          follower.stop();
          tabs.delete(surface);
        }
      });
      return (internals => component(internals, props)) satisfies Component;
    }

    function resolve(surface: string) {
      const name = customEditorOf(surface);
      const component = name === undefined ? undefined : editors[name];
      return component
        ? open({
            surface,
            component
          })
        : undefined;
    }

    surfaceResolvers.add(resolve);
    return () => {
      surfaceResolvers.delete(resolve);
      stopListening();
    };
  };
}
