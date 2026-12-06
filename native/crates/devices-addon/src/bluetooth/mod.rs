//! Bluetooth Low Energy, for the web's `navigator.bluetooth`: Windows' GATT client. Other platforms
//! answer `NotSupportedError`. Every call that waits on the radio runs off the JavaScript thread.
#![expect(
    clippy::needless_pass_by_value,
    reason = "a JavaScript value reaches Rust only as an owned one"
)]

#[cfg(windows)]
mod windows;
#[cfg(windows)]
use windows as platform;

#[cfg(not(windows))]
mod unsupported;
#[cfg(not(windows))]
use unsupported as platform;

use std::sync::Arc;

use napi::bindgen_prelude::{Function, Object, Uint8Array};
use napi::{Env, Result};
use napi_derive::napi;

use crate::background::{run, DeviceData};
use crate::error::closed;

/// A device that advertised while scanning.
#[napi(object)]
pub struct BluetoothAdvert {
    /// What opens it: the address, as 12 hexadecimal digits.
    pub id: String,
    /// The name it advertised.
    pub name: Option<String>,
    /// The services it advertised, as lower-case UUIDs.
    pub services: Vec<String>,
    /// Signal strength in dBm.
    pub rssi: i32,
}

/// A characteristic of an open device.
#[napi(object)]
pub struct CharacteristicAddress {
    /// The service's UUID.
    pub service: String,
    /// The characteristic's UUID.
    pub characteristic: String,
}

/// What a characteristic can do, from its properties.
#[napi(object)]
pub struct CharacteristicInfo {
    /// Its UUID.
    pub uuid: String,
    /// The Bluetooth property bits (broadcast 1, read 2, write without response 4, write 8, notify 16,
    /// indicate 32, signed writes 64, extended 128).
    pub properties: u32,
}

/// Listens for advertisements for `duration_ms`, then answers each device once, strongest last seen.
#[napi(ts_return_type = "Promise<BluetoothAdvert[]>")]
pub fn scan_bluetooth(env: Env, duration_ms: u32) -> Result<Object<'static>> {
    run(env, move || platform::scan(duration_ms))
}

/// An open device.
#[napi]
pub struct BluetoothHandle {
    link: Option<Arc<platform::Link>>,
}

/// Opens a device found by `scan_bluetooth` and keeps it connected until `close`.
#[napi(ts_return_type = "Promise<BluetoothHandle>")]
pub fn open_bluetooth(env: Env, id: String) -> Result<Object<'static>> {
    run(env, move || {
        Ok(BluetoothHandle {
            link: Some(Arc::new(platform::open(&id)?)),
        })
    })
}

impl BluetoothHandle {
    fn link(&self) -> Result<Arc<platform::Link>> {
        self.link.as_ref().map(Arc::clone).ok_or_else(closed)
    }
}

#[napi]
impl BluetoothHandle {
    /// The UUIDs of the device's primary services.
    #[napi(ts_return_type = "Promise<string[]>")]
    pub fn services(&self, env: Env) -> Result<Object<'static>> {
        let link = self.link()?;
        run(env, move || link.services())
    }

    /// The characteristics of one service.
    #[napi(ts_return_type = "Promise<CharacteristicInfo[]>")]
    pub fn characteristics(&self, env: Env, service: String) -> Result<Object<'static>> {
        let link = self.link()?;
        run(env, move || link.characteristics(&service))
    }

    /// Reads a characteristic's value.
    #[napi(ts_return_type = "Promise<Uint8Array>")]
    pub fn read(&self, env: Env, address: CharacteristicAddress) -> Result<Object<'static>> {
        let link = self.link()?;
        run(env, move || link.read(&address).map(Uint8Array::from))
    }

    /// Writes a characteristic's value, waiting for the device's answer when `is_with_response`.
    #[napi(ts_return_type = "Promise<void>")]
    pub fn write(
        &self,
        env: Env,
        address: CharacteristicAddress,
        data: Uint8Array,
        is_with_response: bool,
    ) -> Result<Object<'static>> {
        let link = self.link()?;
        let bytes = data.to_vec();
        run(env, move || link.write(&address, &bytes, is_with_response))
    }

    /// Starts notifications: `on_data` hears each new value of the characteristic.
    #[napi(ts_return_type = "Promise<void>")]
    pub fn subscribe(
        &self,
        env: Env,
        address: CharacteristicAddress,
        on_data: Function<'_, DeviceData, ()>,
    ) -> Result<Object<'static>> {
        let link = self.link()?;
        let heard = crate::background::listener(&on_data)?;
        run(env, move || link.subscribe(&address, heard))
    }

    /// Stops the notifications of a characteristic.
    #[napi(ts_return_type = "Promise<void>")]
    pub fn unsubscribe(&self, env: Env, address: CharacteristicAddress) -> Result<Object<'static>> {
        let link = self.link()?;
        run(env, move || {
            link.unsubscribe(&address);
            Ok(())
        })
    }

    /// Disconnects and releases the device.
    #[napi]
    pub fn close(&mut self) {
        if let Some(link) = self.link.take() {
            link.close();
        }
    }
}
