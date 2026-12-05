/** How often connected devices are looked for, only while something listens. */
export const HOTPLUG_INTERVAL_MS = 2000;

/**
 * Finds devices that came and went by listing them again and again, as no platform reports it the same way.
 *
 * @returns A start for `DeviceEventTarget`, which returns the stop.
 * @example
 *   super(watchHotplug({ list, keyOf: port => port.path, onChange }));
 */
export function watchHotplug<Device>({
  list,
  keyOf,
  onChange
}: {
  list: () => readonly Device[];
  keyOf: (device: Device) => string;
  onChange: (change: { device: Device; isConnected: boolean }) => void;
}) {
  function snapshot() {
    return new Map(list().map(device => [keyOf(device), device]));
  }

  return () => {
    let known = snapshot();
    const timer = setInterval(() => {
      const next = snapshot();
      const gone = [...known].filter(([key]) => !next.has(key));
      const added = [...next].filter(([key]) => !known.has(key));
      known = next;
      for (const [, device] of gone) {
        onChange({
          device,
          isConnected: false
        });
      }

      for (const [, device] of added) {
        onChange({
          device,
          isConnected: true
        });
      }
    }, HOTPLUG_INTERVAL_MS);
    return () => clearInterval(timer);
  };
}
