//! macOS `CoreLocation`. Unverified on a Mac: written against objc2-core-location 0.3.2.

use std::time::{Duration, Instant};

use napi::Result;
use objc2_core_location::{CLAuthorizationStatus, CLLocation, CLLocationManager};
use objc2_foundation::{NSDate, NSRunLoop};

use crate::error::ErrorName;
use crate::geolocation::Position;

const TIMEOUT: Duration = Duration::from_secs(15);
const SLICE_SECONDS: f64 = 0.1;

/// `CoreLocation` reports an unknown value as a negative one.
fn known(value: f64) -> Option<f64> {
    let is_known = value.is_finite() && value >= 0.0;
    is_known.then_some(value)
}

fn position(location: &CLLocation) -> Position {
    // SAFETY: plain getters of a live `CLLocation`.
    unsafe {
        let coordinate = location.coordinate();
        let vertical = known(location.verticalAccuracy());
        Position {
            latitude: coordinate.latitude,
            longitude: coordinate.longitude,
            accuracy: location.horizontalAccuracy(),
            altitude: vertical.map(|_| location.altitude()),
            altitude_accuracy: vertical,
            heading: known(location.course()),
            speed: known(location.speed()),
        }
    }
}

pub(crate) fn locate(_: bool) -> Result<Position> {
    // SAFETY: `CLLocationManager` is created, driven and stopped on this one thread.
    let manager = unsafe { CLLocationManager::new() };
    // SAFETY: a getter of the manager just created.
    let status = unsafe { manager.authorizationStatus() };
    let is_denied = status == CLAuthorizationStatus::Denied;
    let is_restricted = status == CLAuthorizationStatus::Restricted;
    let is_blocked = is_denied || is_restricted;
    if is_blocked {
        return Err(ErrorName::NotAllowed.error("location access is denied for this process"));
    }
    // SAFETY: both calls only message the manager; results arrive through its `location`.
    unsafe {
        manager.requestAlwaysAuthorization();
        manager.startUpdatingLocation();
    }
    let deadline = Instant::now() + TIMEOUT;
    let run_loop = NSRunLoop::currentRunLoop();
    let found = loop {
        // SAFETY: a getter of the running manager.
        if let Some(location) = unsafe { manager.location() } {
            break Some(position(&location));
        }
        let is_expired = Instant::now() >= deadline;
        if is_expired {
            break None;
        }
        // CoreLocation delivers on the run loop of the thread that started it.
        run_loop.runUntilDate(&NSDate::dateWithTimeIntervalSinceNow(SLICE_SECONDS));
    };
    // SAFETY: stops the updates this call started.
    unsafe { manager.stopUpdatingLocation() };
    found.ok_or_else(|| ErrorName::Network.error("no position arrived in time"))
}
