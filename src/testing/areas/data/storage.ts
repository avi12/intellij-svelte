import { PropertiesMessageType } from "#src/protocol/areas/platform/properties.js";
import { SecretsMessageType } from "#src/protocol/areas/platform/secrets.js";
import type { FakeAreaContext } from "#src/testing/areas/runtime/context.js";

/** What the fake IDE answers, and the moves a test can make, for chrome.storage, navigator.credentials and chrome.alarms. */
export function storageFake({ host }: FakeAreaContext) {
  return {
    /**
     * Has the fake IDE keep what the plugin stores (`storage`, `alarms`, `credentials`), in the two maps returned.
     * Off until called, so a test's own `answers` for these messages never clash with it.
     */
    keepStorage() {
      const properties = new Map<string, string>();
      const secrets = new Map<string, string>();
      host.onMessage(PropertiesMessageType.READ_PROPERTY, ({ data: { key } }) => properties.get(key) ?? null);
      host.onMessage(PropertiesMessageType.WRITE_PROPERTY, ({ data: { key, value } }) => {
        properties.set(key, value);
      });
      host.onMessage(SecretsMessageType.READ_SECRET, ({ data: { key } }) => secrets.get(key) ?? null);
      host.onMessage(SecretsMessageType.WRITE_SECRET, ({ data: { key, value } }) => {
        if (value === null) {
          secrets.delete(key);
        } else {
          secrets.set(key, value);
        }
      });
      return {
        properties,
        secrets
      };
    }
  };
}
