//! Linux `GeoClue2` over the system D-Bus. Unverified on Linux: written against zbus 5.12.0.

use std::thread::sleep;
use std::time::{Duration, Instant};

use napi::Result;
use zbus::blocking::{Connection, Proxy};
use zbus::zvariant::OwnedObjectPath;

use crate::error::ErrorName;
use crate::geolocation::Position;

const SERVICE: &str = "org.freedesktop.GeoClue2";
const MANAGER_PATH: &str = "/org/freedesktop/GeoClue2/Manager";
const MANAGER: &str = "org.freedesktop.GeoClue2.Manager";
const CLIENT: &str = "org.freedesktop.GeoClue2.Client";
const LOCATION: &str = "org.freedesktop.GeoClue2.Location";
const NO_LOCATION: &str = "/";
const DESKTOP_ID: &str = "intellij-svelte";
/// `GCLUE_ACCURACY_LEVEL_EXACT`.
const EXACT: u32 = 8;
/// `GCLUE_ACCURACY_LEVEL_CITY`.
const CITY: u32 = 4;
/// `GeoClue2` reports an unknown altitude, speed or heading as these.
const UNKNOWN_ALTITUDE: f64 = -1.797_693_134_862_315_7e308;
const TIMEOUT: Duration = Duration::from_secs(15);
const POLL: Duration = Duration::from_millis(100);

fn failed(error: impl std::fmt::Display) -> napi::Error {
    let text = error.to_string();
    let is_access_denied = text.contains("AccessDenied");
    let is_unauthorized = text.contains("not authorized");
    let is_denied = is_access_denied || is_unauthorized;
    let name = if is_denied {
        ErrorName::NotAllowed
    } else {
        ErrorName::Network
    };
    name.error(text)
}

fn known(value: f64) -> Option<f64> {
    let is_known = value.is_finite() && value >= 0.0;
    is_known.then_some(value)
}

fn read(connection: &Connection, path: &str) -> Result<Position> {
    let location = Proxy::new(connection, SERVICE, path, LOCATION).map_err(failed)?;
    let altitude = location.get_property::<f64>("Altitude").map_err(failed)?;
    let is_altitude_known = altitude.is_finite() && altitude > UNKNOWN_ALTITUDE;
    Ok(Position {
        latitude: location.get_property("Latitude").map_err(failed)?,
        longitude: location.get_property("Longitude").map_err(failed)?,
        accuracy: location.get_property("Accuracy").map_err(failed)?,
        altitude: is_altitude_known.then_some(altitude),
        altitude_accuracy: None,
        heading: known(location.get_property("Heading").map_err(failed)?),
        speed: known(location.get_property("Speed").map_err(failed)?),
    })
}

pub(crate) fn locate(is_high_accuracy: bool) -> Result<Position> {
    let connection = Connection::system().map_err(failed)?;
    let manager = Proxy::new(&connection, SERVICE, MANAGER_PATH, MANAGER).map_err(failed)?;
    let client_path: OwnedObjectPath = manager.call("GetClient", &()).map_err(failed)?;
    let client = Proxy::new(&connection, SERVICE, client_path.as_str(), CLIENT).map_err(failed)?;
    client
        .set_property("DesktopId", DESKTOP_ID)
        .map_err(failed)?;
    let level = if is_high_accuracy { EXACT } else { CITY };
    client
        .set_property("RequestedAccuracyLevel", level)
        .map_err(failed)?;
    client.call::<_, _, ()>("Start", &()).map_err(failed)?;
    let deadline = Instant::now() + TIMEOUT;
    let found = loop {
        let current: OwnedObjectPath = client.get_property("Location").map_err(failed)?;
        let has_location = current.as_str() != NO_LOCATION;
        if has_location {
            break Some(read(&connection, current.as_str()));
        }
        let is_expired = Instant::now() >= deadline;
        if is_expired {
            break None;
        }
        sleep(POLL);
    };
    // The client is the caller's to stop; a failure to stop changes nothing for the position.
    drop(client.call::<_, _, ()>("Stop", &()));
    found.unwrap_or_else(|| Err(ErrorName::Network.error("no position arrived in time")))
}
