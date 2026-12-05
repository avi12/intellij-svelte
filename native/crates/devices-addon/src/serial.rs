//! Serial ports, for the web's `navigator.serial`.
#![expect(
    clippy::needless_pass_by_value,
    reason = "a JavaScript value reaches Rust only as an owned one"
)]

use std::io::{ErrorKind, Read, Write};
use std::sync::{Arc, Mutex, PoisonError};
use std::thread;
use std::time::Duration;

use napi::bindgen_prelude::{Function, Object, Uint8Array};
use napi::{Env, Result};
use napi_derive::napi;
use serialport::{DataBits, FlowControl, Parity, SerialPort, SerialPortType, StopBits};

use crate::background::{listener, run, DeviceData, Reader};
use crate::error::{closed, ErrorName};

const READ_WAIT: Duration = Duration::from_millis(20);
const WRITE_WAIT: Duration = Duration::from_secs(10);
const BUFFER_LENGTH: usize = 4096;
const SEVEN_DATA_BITS: u32 = 7;
const EIGHT_DATA_BITS: u32 = 8;
const ONE_STOP_BIT: u32 = 1;
const TWO_STOP_BITS: u32 = 2;

/// A port of the machine.
#[napi(object)]
pub struct SerialPortEntry {
    /// What opens it, such as `COM3` or `/dev/ttyUSB0`.
    pub path: String,
    /// The USB vendor, of a USB port.
    pub usb_vendor_id: Option<u16>,
    /// The USB product, of a USB port.
    pub usb_product_id: Option<u16>,
    /// The device's name, when it has one.
    pub name: Option<String>,
}

/// How a port opens, in the web's words.
#[napi(object)]
pub struct SerialOpenOptions {
    /// Bits per second.
    pub baud_rate: u32,
    /// 7 or 8.
    pub data_bits: u32,
    /// 1 or 2.
    pub stop_bits: u32,
    /// `none`, `even` or `odd`.
    pub parity: String,
    /// `none` or `hardware`.
    pub flow_control: String,
}

/// The input signals of a port.
#[expect(
    clippy::struct_excessive_bools,
    reason = "the web's SerialInputSignals is four booleans"
)]
#[napi(object)]
pub struct SerialInputSignals {
    /// DCD.
    pub has_carrier: bool,
    /// CTS.
    pub is_clear_to_send: bool,
    /// RI.
    pub is_ringing: bool,
    /// DSR.
    pub is_data_set_ready: bool,
}

/// The serial ports of the machine.
#[napi]
pub fn list_serial_ports() -> Result<Vec<SerialPortEntry>> {
    let ports = serialport::available_ports().map_err(|error| ErrorName::Network.error(error))?;
    Ok(ports
        .into_iter()
        .map(|port| {
            let usb = match port.port_type {
                SerialPortType::UsbPort(usb) => Some(usb),
                _ => None,
            };
            SerialPortEntry {
                path: port.port_name,
                usb_vendor_id: usb.as_ref().map(|info| info.vid),
                usb_product_id: usb.as_ref().map(|info| info.pid),
                name: usb.and_then(|info| info.product),
            }
        })
        .collect())
}

struct Settings {
    data_bits: DataBits,
    stop_bits: StopBits,
    parity: Parity,
    flow_control: FlowControl,
}

fn settings(options: &SerialOpenOptions) -> std::result::Result<Settings, &'static str> {
    Ok(Settings {
        data_bits: match options.data_bits {
            SEVEN_DATA_BITS => DataBits::Seven,
            EIGHT_DATA_BITS => DataBits::Eight,
            _ => return Err("dataBits is 7 or 8"),
        },
        stop_bits: match options.stop_bits {
            ONE_STOP_BIT => StopBits::One,
            TWO_STOP_BITS => StopBits::Two,
            _ => return Err("stopBits is 1 or 2"),
        },
        parity: match options.parity.as_str() {
            "none" => Parity::None,
            "even" => Parity::Even,
            "odd" => Parity::Odd,
            _ => return Err("parity is none, even or odd"),
        },
        flow_control: match options.flow_control.as_str() {
            "none" => FlowControl::None,
            "hardware" => FlowControl::Hardware,
            _ => return Err("flowControl is none or hardware"),
        },
    })
}

type Port = Arc<Mutex<Box<dyn SerialPort>>>;

/// An open port.
#[napi]
pub struct SerialHandle {
    open: Option<(Port, Reader)>,
}

/// Opens a port; `on_data` hears what it sends.
#[napi]
pub fn open_serial(
    path: String,
    options: SerialOpenOptions,
    on_data: Function<'_, DeviceData, ()>,
) -> Result<SerialHandle> {
    let wanted = settings(&options).map_err(|error| ErrorName::InvalidState.error(error))?;
    let failed = |error: serialport::Error| ErrorName::Network.error(format!("{path}: {error}"));
    let port = serialport::new(path.as_str(), options.baud_rate)
        .data_bits(wanted.data_bits)
        .stop_bits(wanted.stop_bits)
        .parity(wanted.parity)
        .flow_control(wanted.flow_control)
        .timeout(WRITE_WAIT)
        .open()
        .map_err(failed)?;
    let mut input = port.try_clone().map_err(failed)?;
    let mut buffer = vec![0; BUFFER_LENGTH];
    let reader = Reader::start(listener(&on_data)?, move || {
        // Asking first keeps the read from blocking, so the write timeout can stay long
        let is_idle = input.bytes_to_read().map_err(|error| error.to_string())? == 0;
        if is_idle {
            thread::sleep(READ_WAIT);
            return Ok(None);
        }

        match input.read(&mut buffer) {
            Ok(length) => Ok(buffer.get(..length).map(<[u8]>::to_vec)),
            Err(error) if error.kind() == ErrorKind::TimedOut => Ok(None),
            Err(error) => Err(error.to_string()),
        }
    })?;
    Ok(SerialHandle {
        open: Some((Arc::new(Mutex::new(port)), reader)),
    })
}

#[napi]
impl SerialHandle {
    fn port(&self) -> Result<&Port> {
        self.open.as_ref().map(|(port, _)| port).ok_or_else(closed)
    }

    fn with<T>(
        &self,
        action: impl FnOnce(&mut Box<dyn SerialPort>) -> serialport::Result<T>,
    ) -> Result<T> {
        let mut port = self.port()?.lock().unwrap_or_else(PoisonError::into_inner);
        action(&mut port).map_err(|error| ErrorName::Network.error(error))
    }

    /// Writes all of `data`; resolves when the port took it.
    #[napi(ts_return_type = "Promise<void>")]
    pub fn write(&self, env: Env, data: Uint8Array) -> Result<Object<'static>> {
        let port = Arc::clone(self.port()?);
        let bytes = data.to_vec();
        run(env, move || {
            let mut port = port.lock().unwrap_or_else(PoisonError::into_inner);
            port.write_all(&bytes)
                .and_then(|()| port.flush())
                .map_err(|error| ErrorName::Network.error(error))
        })
    }

    /// Sets the output signals that are given.
    #[napi]
    pub fn set_signals(
        &self,
        is_data_terminal_ready: Option<bool>,
        is_request_to_send: Option<bool>,
        is_break: Option<bool>,
    ) -> Result<()> {
        self.with(|port| {
            if let Some(level) = is_data_terminal_ready {
                port.write_data_terminal_ready(level)?;
            }
            if let Some(level) = is_request_to_send {
                port.write_request_to_send(level)?;
            }
            match is_break {
                Some(true) => port.set_break(),
                Some(false) => port.clear_break(),
                None => Ok(()),
            }
        })
    }

    /// Reads the input signals.
    #[napi]
    pub fn get_signals(&self) -> Result<SerialInputSignals> {
        self.with(|port| {
            Ok(SerialInputSignals {
                has_carrier: port.read_carrier_detect()?,
                is_clear_to_send: port.read_clear_to_send()?,
                is_ringing: port.read_ring_indicator()?,
                is_data_set_ready: port.read_data_set_ready()?,
            })
        })
    }

    /// Releases the port.
    #[napi]
    pub fn close(&mut self) {
        if let Some((_port, mut reader)) = self.open.take() {
            reader.stop();
        }
    }
}

#[cfg(test)]
mod tests {
    use crate::serial::{settings, SerialOpenOptions, EIGHT_DATA_BITS, ONE_STOP_BIT};

    const BAUD_RATE: u32 = 9600;
    const SIX_DATA_BITS: u32 = 6;

    fn options(data_bits: u32, parity: &str) -> SerialOpenOptions {
        SerialOpenOptions {
            baud_rate: BAUD_RATE,
            data_bits,
            stop_bits: ONE_STOP_BIT,
            parity: parity.to_owned(),
            flow_control: "none".to_owned(),
        }
    }

    #[test]
    fn takes_the_web_values_only() {
        assert!(settings(&options(EIGHT_DATA_BITS, "even")).is_ok());
        assert!(settings(&options(SIX_DATA_BITS, "even")).is_err());
        assert!(settings(&options(EIGHT_DATA_BITS, "mark")).is_err());
    }
}
