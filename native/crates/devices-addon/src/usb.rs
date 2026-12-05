//! USB devices, for the web's `navigator.usb`.
#![expect(
    clippy::needless_pass_by_value,
    reason = "a JavaScript value reaches Rust only as an owned one"
)]

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use napi::bindgen_prelude::{Object, Uint8Array};
use napi::{Env, Result};
use napi_derive::napi;
use nusb::descriptors::TransferType;
use nusb::transfer::{
    Buffer, Bulk, BulkOrInterrupt, ControlIn, ControlOut, ControlType, Direction, In, Interrupt,
    Out, Recipient,
};
use nusb::{list_devices, Device, DeviceInfo, Interface, MaybeFuture};

use crate::background::run;
use crate::error::{closed, ErrorName};

const CONTROL_WAIT: Duration = Duration::from_secs(5);
/// How often a waiting transfer looks whether the device was closed.
const TRANSFER_WAIT: Duration = Duration::from_millis(50);
const IN_ADDRESS: u8 = 0x80;

/// A device of the machine.
#[napi(object)]
pub struct UsbEntry {
    /// What opens it, while it stays connected.
    pub key: String,
    /// The vendor.
    pub vendor_id: u16,
    /// The product.
    pub product_id: u16,
    /// The device class.
    pub device_class: u8,
    /// The device subclass.
    pub device_subclass: u8,
    /// The device protocol.
    pub device_protocol: u8,
    /// The maker's name.
    pub manufacturer_name: Option<String>,
    /// The device's name.
    pub product_name: Option<String>,
    /// Its serial number.
    pub serial_number: Option<String>,
}

/// A control request, in the web's words.
#[napi(object)]
pub struct UsbControlSetup {
    /// `standard`, `class` or `vendor`.
    pub request_type: String,
    /// `device`, `interface`, `endpoint` or `other`.
    pub recipient: String,
    /// `bRequest`.
    pub request: u8,
    /// `wValue`.
    pub value: u16,
    /// `wIndex`.
    pub index: u16,
}

fn failed(error: impl std::fmt::Display) -> napi::Error {
    ErrorName::Network.error(error)
}

fn key(device: &DeviceInfo) -> String {
    format!("{}:{}", device.bus_id(), device.device_address())
}

/// The USB devices of the machine.
#[napi]
pub fn list_usb_devices() -> Result<Vec<UsbEntry>> {
    let devices = list_devices().wait().map_err(failed)?;
    Ok(devices
        .map(|device| UsbEntry {
            key: key(&device),
            vendor_id: device.vendor_id(),
            product_id: device.product_id(),
            device_class: device.class(),
            device_subclass: device.subclass(),
            device_protocol: device.protocol(),
            manufacturer_name: device.manufacturer_string().map(str::to_owned),
            product_name: device.product_string().map(str::to_owned),
            serial_number: device.serial_number().map(str::to_owned),
        })
        .collect())
}

struct Control {
    control_type: ControlType,
    recipient: Recipient,
}

fn control(setup: &UsbControlSetup) -> std::result::Result<Control, &'static str> {
    Ok(Control {
        control_type: match setup.request_type.as_str() {
            "standard" => ControlType::Standard,
            "class" => ControlType::Class,
            "vendor" => ControlType::Vendor,
            _ => return Err("requestType is standard, class or vendor"),
        },
        recipient: match setup.recipient.as_str() {
            "device" => Recipient::Device,
            "interface" => Recipient::Interface,
            "endpoint" => Recipient::Endpoint,
            "other" => Recipient::Other,
            _ => return Err("recipient is device, interface, endpoint or other"),
        },
    })
}

#[derive(Default)]
struct Claims {
    interfaces: HashMap<u8, Interface>,
    is_closed: Arc<AtomicBool>,
}

/// An open device.
#[napi]
pub struct UsbHandle {
    open: Option<Device>,
    claims: Mutex<Claims>,
}

/// Opens a device by the key `list_usb_devices` gave it.
#[napi]
pub fn open_usb(device_key: String) -> Result<UsbHandle> {
    let info = list_devices()
        .wait()
        .map_err(failed)?
        .find(|device| key(device) == device_key)
        .ok_or_else(|| ErrorName::NotFound.error("the device was disconnected"))?;
    let device = info.open().wait().map_err(failed)?;
    Ok(UsbHandle {
        open: Some(device),
        claims: Mutex::default(),
    })
}

/// The interface that has the endpoint, with the endpoint's kind.
fn endpoint_of(claims: &Claims, address: u8) -> Result<(Interface, TransferType)> {
    claims
        .interfaces
        .values()
        .find_map(|interface| {
            let endpoint = interface
                .descriptor()?
                .endpoints()
                .find(|endpoint| endpoint.address() == address)?;
            Some((interface.clone(), endpoint.transfer_type()))
        })
        .ok_or_else(|| ErrorName::NotFound.error("no claimed interface has this endpoint"))
}

fn receive<Kind: BulkOrInterrupt>(
    interface: &Interface,
    address: u8,
    length: usize,
    is_closed: &AtomicBool,
) -> Result<Uint8Array> {
    let mut endpoint = interface.endpoint::<Kind, In>(address).map_err(failed)?;
    // The platforms take whole packets only
    let packet = endpoint.max_packet_size().max(1);
    endpoint.submit(Buffer::new(length.div_ceil(packet).max(1) * packet));
    loop {
        if let Some(completion) = endpoint.wait_next_complete(TRANSFER_WAIT) {
            let length = completion.actual_len;
            let mut bytes = completion.into_result().map_err(failed)?.into_vec();
            bytes.truncate(length);
            return Ok(Uint8Array::from(bytes));
        }

        if is_closed.load(Ordering::Acquire) {
            endpoint.cancel_all();
            return Err(closed());
        }
    }
}

fn send<Kind: BulkOrInterrupt>(
    interface: &Interface,
    address: u8,
    data: Vec<u8>,
    is_closed: &AtomicBool,
) -> Result<u32> {
    let mut endpoint = interface.endpoint::<Kind, Out>(address).map_err(failed)?;
    endpoint.submit(Buffer::from(data));
    loop {
        if let Some(completion) = endpoint.wait_next_complete(TRANSFER_WAIT) {
            let length = completion.actual_len;
            completion.status.map_err(failed)?;
            return u32::try_from(length).map_err(failed);
        }

        if is_closed.load(Ordering::Acquire) {
            endpoint.cancel_all();
            return Err(closed());
        }
    }
}

#[napi]
impl UsbHandle {
    fn device(&self) -> Result<&Device> {
        self.open.as_ref().ok_or_else(closed)
    }

    fn claims(&self) -> MutexGuard<'_, Claims> {
        self.claims.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn interface(&self, number: u8) -> Result<Interface> {
        self.claims()
            .interfaces
            .get(&number)
            .cloned()
            .ok_or_else(|| ErrorName::InvalidState.error("the interface is not claimed"))
    }

    /// Selects a configuration.
    #[napi]
    pub fn select_configuration(&self, configuration: u8) -> Result<()> {
        self.device()?
            .set_configuration(configuration)
            .wait()
            .map_err(failed)
    }

    /// Claims an interface.
    #[napi]
    pub fn claim_interface(&self, number: u8) -> Result<()> {
        let interface = self
            .device()?
            .claim_interface(number)
            .wait()
            .map_err(failed)?;
        self.claims().interfaces.insert(number, interface);
        Ok(())
    }

    /// Lets go of an interface.
    #[napi]
    pub fn release_interface(&self, number: u8) {
        self.claims().interfaces.remove(&number);
    }

    /// Selects an alternate setting of a claimed interface.
    #[napi]
    pub fn select_alternate_interface(&self, number: u8, alternate: u8) -> Result<()> {
        self.interface(number)?
            .set_alt_setting(alternate)
            .wait()
            .map_err(failed)
    }

    /// The interface a control request goes through: the one it addresses, else any claimed one,
    /// which Windows needs even for a request to the device.
    fn control_interface(&self, index: u16) -> Result<Interface> {
        let [number, _] = index.to_le_bytes();
        let claims = self.claims();
        claims
            .interfaces
            .get(&number)
            .or_else(|| claims.interfaces.values().next())
            .cloned()
            .ok_or_else(|| ErrorName::InvalidState.error("claim an interface first"))
    }

    /// Reads with a control request.
    #[napi(ts_return_type = "Promise<Uint8Array>")]
    pub fn control_transfer_in(
        &self,
        env: Env,
        setup: UsbControlSetup,
        length: u16,
    ) -> Result<Object<'static>> {
        let wanted = control(&setup).map_err(|error| ErrorName::InvalidState.error(error))?;
        let interface = self.control_interface(setup.index)?;
        run(env, move || {
            let request = ControlIn {
                control_type: wanted.control_type,
                recipient: wanted.recipient,
                request: setup.request,
                value: setup.value,
                index: setup.index,
                length,
            };
            let bytes = interface
                .control_in(request, CONTROL_WAIT)
                .wait()
                .map_err(failed)?;
            Ok(Uint8Array::from(bytes))
        })
    }

    /// Writes with a control request.
    #[napi(ts_return_type = "Promise<void>")]
    pub fn control_transfer_out(
        &self,
        env: Env,
        setup: UsbControlSetup,
        data: Uint8Array,
    ) -> Result<Object<'static>> {
        let wanted = control(&setup).map_err(|error| ErrorName::InvalidState.error(error))?;
        let interface = self.control_interface(setup.index)?;
        let bytes = data.to_vec();
        run(env, move || {
            let request = ControlOut {
                control_type: wanted.control_type,
                recipient: wanted.recipient,
                request: setup.request,
                value: setup.value,
                index: setup.index,
                data: &bytes,
            };
            interface
                .control_out(request, CONTROL_WAIT)
                .wait()
                .map_err(failed)
        })
    }

    /// Reads from a bulk or interrupt endpoint; waits until the device answers or is closed.
    #[napi(ts_return_type = "Promise<Uint8Array>")]
    pub fn transfer_in(&self, env: Env, endpoint: u8, length: u32) -> Result<Object<'static>> {
        let address = endpoint | IN_ADDRESS;
        let claims = self.claims();
        let (interface, kind) = endpoint_of(&claims, address)?;
        let is_closed = Arc::clone(&claims.is_closed);
        let length = usize::try_from(length).map_err(failed)?;
        run(env, move || match kind {
            TransferType::Bulk => receive::<Bulk>(&interface, address, length, &is_closed),
            TransferType::Interrupt => {
                receive::<Interrupt>(&interface, address, length, &is_closed)
            }
            _ => Err(ErrorName::NotSupported.error("isochronous and control endpoints")),
        })
    }

    /// Writes to a bulk or interrupt endpoint; answers how many bytes went.
    #[napi(ts_return_type = "Promise<number>")]
    pub fn transfer_out(
        &self,
        env: Env,
        endpoint: u8,
        data: Uint8Array,
    ) -> Result<Object<'static>> {
        let claims = self.claims();
        let (interface, kind) = endpoint_of(&claims, endpoint)?;
        let is_closed = Arc::clone(&claims.is_closed);
        let bytes = data.to_vec();
        run(env, move || match kind {
            TransferType::Bulk => send::<Bulk>(&interface, endpoint, bytes, &is_closed),
            TransferType::Interrupt => send::<Interrupt>(&interface, endpoint, bytes, &is_closed),
            _ => Err(ErrorName::NotSupported.error("isochronous and control endpoints")),
        })
    }

    /// Clears a halted endpoint; `is_in` says which direction.
    #[napi]
    pub fn clear_halt(&self, endpoint: u8, is_in: bool) -> Result<()> {
        let direction = if is_in { Direction::In } else { Direction::Out };
        let address = match direction {
            Direction::In => endpoint | IN_ADDRESS,
            Direction::Out => endpoint,
        };
        let (interface, kind) = endpoint_of(&self.claims(), address)?;
        let cleared = match (kind, direction) {
            (TransferType::Bulk, Direction::In) => interface
                .endpoint::<Bulk, In>(address)
                .and_then(|mut found| found.clear_halt().wait()),
            (TransferType::Bulk, Direction::Out) => interface
                .endpoint::<Bulk, Out>(address)
                .and_then(|mut found| found.clear_halt().wait()),
            (TransferType::Interrupt, Direction::In) => interface
                .endpoint::<Interrupt, In>(address)
                .and_then(|mut found| found.clear_halt().wait()),
            (TransferType::Interrupt, Direction::Out) => interface
                .endpoint::<Interrupt, Out>(address)
                .and_then(|mut found| found.clear_halt().wait()),
            _ => return Err(ErrorName::NotSupported.error("only bulk and interrupt halt")),
        };
        cleared.map_err(failed)
    }

    /// Resets the device.
    #[napi]
    pub fn reset(&self) -> Result<()> {
        self.device()?.reset().wait().map_err(failed)
    }

    /// Releases the device; waiting transfers end.
    #[napi]
    pub fn close(&mut self) {
        let mut claims = self.claims.lock().unwrap_or_else(PoisonError::into_inner);
        claims.is_closed.store(true, Ordering::Release);
        claims.interfaces.clear();
        self.open = None;
    }
}

#[cfg(test)]
mod tests {
    use crate::usb::{control, UsbControlSetup};

    const GET_DESCRIPTOR: u8 = 6;

    #[test]
    fn takes_the_web_words_only() {
        let setup = |request_type: &str| UsbControlSetup {
            request_type: request_type.to_owned(),
            recipient: "device".to_owned(),
            request: GET_DESCRIPTOR,
            value: 0,
            index: 0,
        };
        assert!(control(&setup("vendor")).is_ok());
        assert!(control(&setup("reserved")).is_err());
    }
}
