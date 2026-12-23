import type { PluginFeatureContext } from "#src/app/feature.js";
import { receiveCapabilityState } from "#src/ide/project/capabilities/capabilities.js";
import { CapabilitiesMessageType } from "#src/protocol/areas/project/capabilities.js";

/**
 * Hears the project getting a capability or losing it. Every plugin attaches it: the host reports whether or not
 * anything listens, and a report nobody takes is an error in its log.
 */
export function capabilitiesFeature({ link }: PluginFeatureContext) {
  link.onMessage(CapabilitiesMessageType.CAPABILITY_CHANGED, ({ data }) =>
    receiveCapabilityState({
      link,
      state: data
    })
  );
}
