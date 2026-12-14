//! A platform without a Bluetooth backend.
#![expect(
    clippy::unused_self,
    reason = "the stubs keep the signatures of the Windows backend"
)]

use napi::Result;

use crate::background::Listener;
use crate::bluetooth::{BluetoothAdvert, CharacteristicAddress, CharacteristicInfo};
use crate::error::ErrorName;

fn missing() -> napi::Error {
    ErrorName::NotSupported.error("Bluetooth is implemented on Windows only so far")
}

/// What an open device holds; nothing here.
pub(super) struct Link;

pub(super) fn scan(_: u32) -> Result<Vec<BluetoothAdvert>> {
    Err(missing())
}

pub(super) fn open(_: &str) -> Result<Link> {
    Err(missing())
}

impl Link {
    pub(super) fn services(&self) -> Result<Vec<String>> {
        Err(missing())
    }

    pub(super) fn characteristics(&self, _: &str) -> Result<Vec<CharacteristicInfo>> {
        Err(missing())
    }

    pub(super) fn read(&self, _: &CharacteristicAddress) -> Result<Vec<u8>> {
        Err(missing())
    }

    pub(super) fn write(&self, _: &CharacteristicAddress, _: &[u8], _: bool) -> Result<()> {
        Err(missing())
    }

    pub(super) fn subscribe(&self, _: &CharacteristicAddress, _: Listener) -> Result<()> {
        Err(missing())
    }

    pub(super) fn unsubscribe(&self, _: &CharacteristicAddress) {}

    pub(super) fn close(&self) {}
}
