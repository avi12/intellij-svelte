//! Human interface devices, for the web's `navigator.hid`. Every report crosses with its report id
//! first, zero for a device that numbers none.
#![expect(
    clippy::needless_pass_by_value,
    reason = "a JavaScript value reaches Rust only as an owned one"
)]

use std::ffi::CString;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Duration;

use hidapi::{HidApi, HidDevice, HidError};
use napi::bindgen_prelude::{Function, Object, Uint8Array};
use napi::{Env, Result};
use napi_derive::napi;

use crate::background::{listener, run, DeviceData, Reader};
use crate::error::{closed, ErrorName};

const READ_WAIT_MS: i32 = 10;
/// Leaves the device free for a write between two reads.
const READ_PAUSE: Duration = Duration::from_millis(2);
const REPORT_LENGTH: usize = 4096;
const DESCRIPTOR_LENGTH: usize = 4096;

const LONG_ITEM: u8 = 0xfe;
const TAG_MASK: u8 = 0xfc;
const REPORT_ID_TAG: u8 = 0x84;
const SIZE_MASK: u8 = 0x03;
/// The size code that stands for four bytes of data.
const FOUR_BYTE_CODE: u8 = 3;
const FOUR_BYTES: usize = 4;

/// A top-level collection of a device: the platforms list each as its own.
#[napi(object)]
pub struct HidEntry {
    /// What opens it.
    pub path: String,
    /// The vendor.
    pub vendor_id: u16,
    /// The product.
    pub product_id: u16,
    /// The device's name.
    pub product_name: Option<String>,
    /// The collection's usage page.
    pub usage_page: u16,
    /// The collection's usage.
    pub usage: u16,
}

fn failed(error: HidError) -> napi::Error {
    ErrorName::Network.error(error)
}

/// The human interface devices of the machine.
#[napi]
pub fn list_hid_devices() -> Result<Vec<HidEntry>> {
    let api = HidApi::new().map_err(failed)?;
    Ok(api
        .device_list()
        .map(|device| HidEntry {
            path: device.path().to_string_lossy().into_owned(),
            vendor_id: device.vendor_id(),
            product_id: device.product_id(),
            product_name: device.product_string().map(str::to_owned),
            usage_page: device.usage_page(),
            usage: device.usage(),
        })
        .collect())
}

/// Whether a report descriptor declares report ids.
fn uses_report_ids(descriptor: &[u8]) -> bool {
    let mut rest = descriptor;
    while let Some((&prefix, after)) = rest.split_first() {
        let is_long = prefix == LONG_ITEM;
        if is_long {
            let length = after.first().map_or(0, |&size| usize::from(size));
            rest = after.get(length + 2..).unwrap_or_default();
            continue;
        }

        let is_report_id = prefix & TAG_MASK == REPORT_ID_TAG;
        if is_report_id {
            return true;
        }

        let size = match prefix & SIZE_MASK {
            FOUR_BYTE_CODE => FOUR_BYTES,
            size => usize::from(size),
        };
        rest = after.get(size..).unwrap_or_default();
    }

    false
}

fn report(report_id: u8, data: &[u8]) -> Vec<u8> {
    let mut bytes = Vec::with_capacity(data.len() + 1);
    bytes.push(report_id);
    bytes.extend_from_slice(data);
    bytes
}

type Device = Arc<Mutex<HidDevice>>;

fn lock(device: &Device) -> MutexGuard<'_, HidDevice> {
    device.lock().unwrap_or_else(PoisonError::into_inner)
}

/// An open device.
#[napi]
pub struct HidHandle {
    open: Option<(Device, Reader)>,
}

/// Opens a device; `on_data` hears its input reports.
#[napi]
pub fn open_hid(path: String, on_data: Function<'_, DeviceData, ()>) -> Result<HidHandle> {
    let api = HidApi::new().map_err(failed)?;
    let name = CString::new(path).map_err(|error| ErrorName::InvalidState.error(error))?;
    let device = api.open_path(&name).map_err(failed)?;
    let mut descriptor = vec![0; DESCRIPTOR_LENGTH];
    let length = device
        .get_report_descriptor(&mut descriptor)
        .map_err(failed)?;
    let is_numbered = descriptor.get(..length).is_some_and(uses_report_ids);
    let device = Arc::new(Mutex::new(device));
    let input = Arc::clone(&device);
    let mut buffer = vec![0; REPORT_LENGTH];
    let reader = Reader::start(listener(&on_data)?, move || {
        let read = lock(&input).read_timeout(&mut buffer, READ_WAIT_MS);
        let length = read.map_err(|error| error.to_string())?;
        let is_idle = length == 0;
        if is_idle {
            thread::sleep(READ_PAUSE);
            return Ok(None);
        }

        let bytes = buffer.get(..length).unwrap_or_default();
        Ok(Some(if is_numbered {
            bytes.to_vec()
        } else {
            report(0, bytes)
        }))
    })?;
    Ok(HidHandle {
        open: Some((device, reader)),
    })
}

#[napi]
impl HidHandle {
    fn device(&self) -> Result<Device> {
        self.open
            .as_ref()
            .map(|(device, _)| Arc::clone(device))
            .ok_or_else(closed)
    }

    /// Sends an output report.
    #[napi(ts_return_type = "Promise<void>")]
    pub fn send_report(
        &self,
        env: Env,
        report_id: u8,
        data: Uint8Array,
    ) -> Result<Object<'static>> {
        let device = self.device()?;
        let bytes = report(report_id, &data);
        run(env, move || {
            lock(&device).write(&bytes).map(drop).map_err(failed)
        })
    }

    /// Sends a feature report.
    #[napi(ts_return_type = "Promise<void>")]
    pub fn send_feature_report(
        &self,
        env: Env,
        report_id: u8,
        data: Uint8Array,
    ) -> Result<Object<'static>> {
        let device = self.device()?;
        let bytes = report(report_id, &data);
        run(env, move || {
            lock(&device).send_feature_report(&bytes).map_err(failed)
        })
    }

    /// Asks for a feature report; its first byte is the report id.
    #[napi(ts_return_type = "Promise<Uint8Array>")]
    pub fn receive_feature_report(&self, env: Env, report_id: u8) -> Result<Object<'static>> {
        let device = self.device()?;
        run(env, move || {
            let mut buffer = vec![0; REPORT_LENGTH];
            if let Some(first) = buffer.first_mut() {
                *first = report_id;
            }
            let length = lock(&device)
                .get_feature_report(&mut buffer)
                .map_err(failed)?;
            buffer.truncate(length);
            Ok(Uint8Array::from(buffer))
        })
    }

    /// Releases the device.
    #[napi]
    pub fn close(&mut self) {
        if let Some((_device, mut reader)) = self.open.take() {
            reader.stop();
        }
    }
}

#[cfg(test)]
mod tests {
    use crate::hid::{report, uses_report_ids};

    #[test]
    fn finds_report_ids_between_other_items() {
        // Usage Page (vendor), Usage, Collection, Report ID 1
        assert!(uses_report_ids(&[
            0x06, 0x00, 0xff, 0x09, 0x01, 0xa1, 0x01, 0x85, 0x01, 0xc0
        ]));
        // A usage page whose data byte is the report id tag
        assert!(!uses_report_ids(&[0x06, 0x85, 0xff, 0x09, 0x01, 0xc0]));
    }

    #[test]
    fn puts_the_report_id_first() {
        assert_eq!(report(2, &[7, 8]), [2, 7, 8]);
    }
}
