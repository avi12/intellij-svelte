//! MIDI ports, for the web's `navigator.requestMIDIAccess`.
#![expect(
    clippy::needless_pass_by_value,
    reason = "a JavaScript value reaches Rust only as an owned one"
)]

use midir::{MidiInput, MidiInputConnection, MidiOutput, MidiOutputConnection};
use napi::bindgen_prelude::{Function, Uint8Array};
use napi::threadsafe_function::ThreadsafeFunctionCallMode;
use napi::Result;
use napi_derive::napi;

use crate::background::{listener, DeviceData};
use crate::error::{closed, ErrorName};

const CLIENT_NAME: &str = "intellij-svelte";

/// A port of the machine.
#[napi(object)]
pub struct MidiEntry {
    /// What opens it.
    pub id: String,
    /// Its name.
    pub name: String,
    /// Whether it sends to the machine; else it is an output.
    pub is_input: bool,
}

fn failed(error: impl std::fmt::Display) -> napi::Error {
    ErrorName::Network.error(error)
}

/// The MIDI inputs and outputs of the machine.
#[napi]
pub fn list_midi_ports() -> Result<Vec<MidiEntry>> {
    let input = MidiInput::new(CLIENT_NAME).map_err(failed)?;
    let output = MidiOutput::new(CLIENT_NAME).map_err(failed)?;
    let inputs = input.ports().into_iter().filter_map(|port| {
        let name = input.port_name(&port).ok()?;
        Some(MidiEntry {
            id: port.id(),
            name,
            is_input: true,
        })
    });
    let outputs = output.ports().into_iter().filter_map(|port| {
        let name = output.port_name(&port).ok()?;
        Some(MidiEntry {
            id: port.id(),
            name,
            is_input: false,
        })
    });
    Ok(inputs.chain(outputs).collect())
}

fn gone(id: &str) -> napi::Error {
    ErrorName::InvalidState.error(format!("no MIDI port {id}"))
}

/// An open input.
#[napi]
pub struct MidiInputHandle {
    open: Option<MidiInputConnection<()>>,
}

/// Opens an input; `on_data` hears its messages.
#[napi]
pub fn open_midi_input(
    id: String,
    on_data: Function<'_, DeviceData, ()>,
) -> Result<MidiInputHandle> {
    let input = MidiInput::new(CLIENT_NAME).map_err(failed)?;
    let port = input.find_port_by_id(&id).ok_or_else(|| gone(&id))?;
    let heard = listener(&on_data)?;
    let connection = input
        .connect(
            &port,
            CLIENT_NAME,
            move |_, message, ()| {
                let event = DeviceData {
                    data: Some(Uint8Array::from(message.to_vec())),
                    error: None,
                };
                heard.call(event, ThreadsafeFunctionCallMode::NonBlocking);
            },
            (),
        )
        .map_err(failed)?;
    Ok(MidiInputHandle {
        open: Some(connection),
    })
}

#[napi]
impl MidiInputHandle {
    /// Releases the port.
    #[napi]
    pub fn close(&mut self) {
        if let Some(connection) = self.open.take() {
            connection.close();
        }
    }
}

/// An open output.
#[napi]
pub struct MidiOutputHandle {
    open: Option<MidiOutputConnection>,
}

/// Opens an output.
#[napi]
pub fn open_midi_output(id: String) -> Result<MidiOutputHandle> {
    let output = MidiOutput::new(CLIENT_NAME).map_err(failed)?;
    let port = output.find_port_by_id(&id).ok_or_else(|| gone(&id))?;
    let connection = output.connect(&port, CLIENT_NAME).map_err(failed)?;
    Ok(MidiOutputHandle {
        open: Some(connection),
    })
}

#[napi]
impl MidiOutputHandle {
    /// Sends one message.
    #[napi]
    pub fn send(&mut self, message: Uint8Array) -> Result<()> {
        self.open
            .as_mut()
            .ok_or_else(closed)?
            .send(&message)
            .map_err(failed)
    }

    /// Releases the port.
    #[napi]
    pub fn close(&mut self) {
        if let Some(connection) = self.open.take() {
            connection.close();
        }
    }
}
