//! A platform without a location source.

use napi::Result;

use crate::error::ErrorName;
use crate::geolocation::Position;

pub(crate) fn locate(_: bool) -> Result<Position> {
    Err(ErrorName::NotSupported.error("geolocation is not implemented on this platform"))
}
