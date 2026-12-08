//! The control request of a USB transfer, in the web's words.

use napi_derive::napi;
use nusb::transfer::{ControlType, Recipient};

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

pub(super) struct Control {
    pub(super) control_type: ControlType,
    pub(super) recipient: Recipient,
}

pub(super) fn control(setup: &UsbControlSetup) -> Result<Control, &'static str> {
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

#[cfg(test)]
mod tests {
    use crate::usb::setup::{control, UsbControlSetup};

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
