//! Where the machine is, for the web's `navigator.geolocation`: Windows location services, macOS
//! `CoreLocation` and Linux `GeoClue2`. Any other platform answers `NotSupportedError`.

use napi::bindgen_prelude::Object;
use napi::{Env, Result};
use napi_derive::napi;

use crate::background::run;

/// A position, in the web's units; a value the platform does not know is absent.
#[napi(object)]
pub struct Position {
    /// Degrees.
    pub latitude: f64,
    /// Degrees.
    pub longitude: f64,
    /// Metres.
    pub accuracy: f64,
    /// Metres above the ellipsoid.
    pub altitude: Option<f64>,
    /// Metres.
    pub altitude_accuracy: Option<f64>,
    /// Degrees from true north.
    pub heading: Option<f64>,
    /// Metres per second.
    pub speed: Option<f64>,
}

#[cfg(windows)]
mod windows;
#[cfg(windows)]
use windows as platform;

#[cfg(target_os = "macos")]
mod macos;
#[cfg(target_os = "macos")]
use macos as platform;

#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "linux")]
use linux as platform;

#[cfg(not(any(windows, target_os = "macos", target_os = "linux")))]
mod unsupported;
#[cfg(not(any(windows, target_os = "macos", target_os = "linux")))]
use unsupported as platform;

/// Asks the platform where the machine is.
#[napi(ts_return_type = "Promise<Position>")]
pub fn locate(env: Env, is_high_accuracy: bool) -> Result<Object<'static>> {
    run(env, move || platform::locate(is_high_accuracy))
}
