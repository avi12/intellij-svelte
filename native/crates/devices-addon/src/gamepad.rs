//! Game controllers, for the web's `navigator.getGamepads`, in the web's standard mapping. On
//! Windows they are read through `XInput`, which needs no window of its own.

use std::cell::RefCell;

use gilrs::{Axis, Button, Gamepad, Gilrs};
use napi::Result;
use napi_derive::napi;

use crate::error::ErrorName;

/// The buttons, each at its index in the web's standard mapping.
const STANDARD_BUTTONS: [Button; 17] = [
    Button::South,
    Button::East,
    Button::West,
    Button::North,
    Button::LeftTrigger,
    Button::RightTrigger,
    Button::LeftTrigger2,
    Button::RightTrigger2,
    Button::Select,
    Button::Start,
    Button::LeftThumb,
    Button::RightThumb,
    Button::DPadUp,
    Button::DPadDown,
    Button::DPadLeft,
    Button::DPadRight,
    Button::Mode,
];

/// A button's state.
#[napi(object)]
pub struct GamepadButtonEntry {
    /// Whether it is down.
    pub is_pressed: bool,
    /// How far, 0 to 1.
    pub value: f64,
}

/// A connected controller's state.
#[napi(object)]
pub struct GamepadEntry {
    /// Its slot.
    pub index: u32,
    /// Its name.
    pub id: String,
    /// The standard mapping's buttons.
    pub buttons: Vec<GamepadButtonEntry>,
    /// Left x, left y, right x, right y; down is positive, as on the web.
    pub axes: Vec<f64>,
}

thread_local! {
    // Only the JavaScript thread asks, and the library's state stays on the thread that made it
    static CONTROLLERS: RefCell<Option<Gilrs>> = const { RefCell::new(None) };
}

fn web_axes(left_x: f32, left_y: f32, right_x: f32, right_y: f32) -> Vec<f64> {
    vec![
        left_x.into(),
        (-left_y).into(),
        right_x.into(),
        (-right_y).into(),
    ]
}

fn entry(index: u32, gamepad: &Gamepad<'_>) -> GamepadEntry {
    let buttons = STANDARD_BUTTONS
        .iter()
        .map(|&button| {
            let data = gamepad.button_data(button);
            GamepadButtonEntry {
                is_pressed: data.is_some_and(gilrs::ev::state::ButtonData::is_pressed),
                value: data.map_or(0.0, |state| state.value().into()),
            }
        })
        .collect();
    GamepadEntry {
        index,
        id: gamepad.name().to_owned(),
        buttons,
        axes: web_axes(
            gamepad.value(Axis::LeftStickX),
            gamepad.value(Axis::LeftStickY),
            gamepad.value(Axis::RightStickX),
            gamepad.value(Axis::RightStickY),
        ),
    }
}

/// The connected controllers as they are now.
#[napi]
pub fn read_gamepads() -> Result<Vec<GamepadEntry>> {
    CONTROLLERS.with_borrow_mut(|controllers| {
        if controllers.is_none() {
            let created = Gilrs::new().map_err(|error| ErrorName::NotSupported.error(error))?;
            *controllers = Some(created);
        }
        let Some(library) = controllers.as_mut() else {
            return Ok(Vec::new());
        };

        // Reading the events is what updates the state
        while library.next_event().is_some() {}
        Ok(library
            .gamepads()
            .filter_map(|(id, gamepad)| {
                let index = u32::try_from(usize::from(id)).ok()?;
                Some(entry(index, &gamepad))
            })
            .collect())
    })
}

#[cfg(test)]
mod tests {
    use crate::gamepad::web_axes;

    #[test]
    fn turns_the_vertical_axes_downward() {
        assert_eq!(web_axes(0.5, 1.0, -0.5, -1.0), [0.5, -1.0, -0.5, 1.0]);
    }
}
