import { holdUntilStop } from "#src/ide/session.js";
import { failed, ok, type Outcome, OutcomeKind } from "#src/outcome/outcome.js";
import { positionSchema } from "#src/web-apis/devices/addon/exports.js";
import { devicesAddon } from "#src/web-apis/devices/addon/load.js";
import { DeviceErrorName, settleAddon } from "#src/web-apis/devices/core/errors.js";
import { confirm } from "#src/web-apis/page/dialogs.js";

const WATCH_INTERVAL_MS = 5000;

/** Why the consent prompt did not allow a location. */
const GeolocationConsent = {
  DENIED: "denied"
} as const;

type GeolocationConsent = (typeof GeolocationConsent)[keyof typeof GeolocationConsent];

/** The web's `PositionOptions`; `maximumAge` is the platform's. */
export interface PositionOptions {
  readonly enableHighAccuracy?: boolean;
  readonly timeout?: number;
}

/** The web's `GeolocationPositionError`. */
export class GeolocationPositionError extends Error {
  static readonly PERMISSION_DENIED = 1;
  static readonly POSITION_UNAVAILABLE = 2;
  static readonly TIMEOUT = 3;
  readonly code: number;

  constructor({ code, message }: { code: number; message: string }) {
    super(message);
    this.name = "GeolocationPositionError";
    this.code = code;
  }
}

function toPosition(answer: unknown) {
  const coords = positionSchema.parse(answer);
  return {
    coords: {
      latitude: coords.latitude,
      longitude: coords.longitude,
      accuracy: coords.accuracy,
      altitude: coords.altitude ?? null,
      altitudeAccuracy: coords.altitudeAccuracy ?? null,
      heading: coords.heading ?? null,
      speed: coords.speed ?? null
    },
    timestamp: Date.now()
  };
}

/** The web's `GeolocationPosition`. */
export type GeolocationPosition = ReturnType<typeof toPosition>;

// An error a callback threw, which a page would report
function report(error: unknown) {
  console.error("A geolocation callback failed:", error);
}

type Success = (position: GeolocationPosition) => void;
type Failure = (error: GeolocationPositionError) => void;

function toError(error: unknown) {
  if (error instanceof GeolocationPositionError) {
    return error;
  }

  const isDenied = error instanceof DOMException && error.name === DeviceErrorName.NOT_ALLOWED;
  return new GeolocationPositionError({
    code: isDenied ? GeolocationPositionError.PERMISSION_DENIED : GeolocationPositionError.POSITION_UNAVAILABLE,
    message: error instanceof Error ? error.message : String(error)
  });
}

/** The web's `Geolocation`: where the machine the IDE runs on is. Windows, macOS (CoreLocation) and Linux (GeoClue2); the last two are not yet verified on a machine. */
class Geolocation {
  #consent: Promise<Outcome<void, GeolocationConsent>> | undefined;
  readonly #watches = new Map<number, () => void>();
  #nextWatch = 1;

  // Positional, as the web's are
  getCurrentPosition(success: Success, failure?: Failure | null, options: PositionOptions = {}) {
    this.#locate(options)
      .then(success, (error: unknown) => failure?.(toError(error)))
      .catch(report);
  }

  watchPosition(success: Success, failure?: Failure | null, options: PositionOptions = {}) {
    const id = this.#nextWatch;
    this.#nextWatch += 1;
    let last: string | undefined;
    let isCleared = false;
    let isAsking = false;
    const look = async () => {
      if (isAsking) {
        return;
      }

      isAsking = true;
      try {
        const position = await this.#locate(options);
        const next = JSON.stringify(position.coords);
        const isNews = !isCleared && next !== last;
        if (isNews) {
          last = next;
          success(position);
        }
      } catch (error) {
        if (!isCleared) {
          failure?.(toError(error));
        }
      } finally {
        isAsking = false;
      }
    };
    const timer = setInterval(() => look().catch(report), WATCH_INTERVAL_MS);
    const letGo = holdUntilStop(() => this.clearWatch(id));
    this.#watches.set(id, () => {
      isCleared = true;
      clearInterval(timer);
      letGo();
    });
    look().catch(report);
    return id;
  }

  clearWatch(id: number) {
    const clear = this.#watches.get(id);
    this.#watches.delete(id);
    clear?.();
  }

  async #locate({ enableHighAccuracy = false, timeout }: PositionOptions) {
    // The browser's permission prompt, once a run
    this.#consent ??= confirm("Allow this plugin to know your location?").then(isAllowed =>
      isAllowed ? ok(undefined) : failed(GeolocationConsent.DENIED)
    );

    const consent = await this.#consent;
    if (consent.kind === OutcomeKind.FAILED) {
      throw new GeolocationPositionError({
        code: GeolocationPositionError.PERMISSION_DENIED,
        message: "The user denied geolocation."
      });
    }

    const found = settleAddon(() => devicesAddon().locate(enableHighAccuracy));
    if (timeout === undefined) {
      return toPosition(await found);
    }

    const late = Promise.withResolvers<never>();
    const timer = setTimeout(() => {
      late.reject(
        new GeolocationPositionError({
          code: GeolocationPositionError.TIMEOUT,
          message: `No position within ${timeout} ms.`
        })
      );
    }, timeout);
    try {
      return toPosition(await Promise.race([found, late.promise]));
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * The web's `navigator.geolocation`.
 *
 * @example
 *   geolocation.getCurrentPosition(({ coords }) => console.log(coords.latitude));
 */
export const geolocation = new Geolocation();
