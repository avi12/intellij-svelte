//! Where the machine is, for the web's `navigator.geolocation`: Windows location services. Other
//! platforms answer `NotSupportedError`.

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
mod platform {
    use napi::Result;
    use windows::Devices::Geolocation::{Geolocator, PositionAccuracy};
    use windows::Foundation::IReference;

    use crate::error::ErrorName;
    use crate::geolocation::Position;

    const ACCESS_DENIED: i32 = i32::from_ne_bytes(0x8007_0005_u32.to_ne_bytes());

    fn failed(error: windows::core::Error) -> napi::Error {
        let is_denied = error.code().0 == ACCESS_DENIED;
        let name = if is_denied {
            ErrorName::NotAllowed
        } else {
            ErrorName::Network
        };
        name.error(error)
    }

    fn known(value: windows::core::Result<IReference<f64>>) -> Option<f64> {
        value
            .and_then(|reference| reference.Value())
            .ok()
            .filter(|number| number.is_finite())
    }

    pub(crate) fn locate(is_high_accuracy: bool) -> Result<Position> {
        let locator = Geolocator::new().map_err(failed)?;
        let accuracy = if is_high_accuracy {
            PositionAccuracy::High
        } else {
            PositionAccuracy::Default
        };
        locator.SetDesiredAccuracy(accuracy).map_err(failed)?;
        let found = locator
            .GetGeopositionAsync()
            .and_then(|request| request.join());
        let coordinate = found
            .and_then(|position| position.Coordinate())
            .map_err(failed)?;
        let point = coordinate
            .Point()
            .and_then(|point| point.Position())
            .map_err(failed)?;
        Ok(Position {
            latitude: point.Latitude,
            longitude: point.Longitude,
            accuracy: coordinate.Accuracy().map_err(failed)?,
            altitude: Some(point.Altitude),
            altitude_accuracy: known(coordinate.AltitudeAccuracy()),
            heading: known(coordinate.Heading()),
            speed: known(coordinate.Speed()),
        })
    }
}

#[cfg(not(windows))]
mod platform {
    use napi::Result;

    use crate::error::ErrorName;
    use crate::geolocation::Position;

    pub(crate) fn locate(_: bool) -> Result<Position> {
        Err(ErrorName::NotSupported.error("geolocation is only implemented on Windows"))
    }
}

/// Asks the platform where the machine is.
#[napi(ts_return_type = "Promise<Position>")]
pub fn locate(env: Env, is_high_accuracy: bool) -> Result<Object<'static>> {
    run(env, move || platform::locate(is_high_accuracy))
}
