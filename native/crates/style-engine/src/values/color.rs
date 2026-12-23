//! Colors: hex, the names, the color functions, mixes of them and colors made from another.

mod argb;
mod mix;
mod named;
mod parse;
mod relative;
pub(crate) mod space;
mod system;

pub(crate) use argb::argb;
pub(crate) use mix::Interpolation;
pub(crate) use parse::color_of;
pub(crate) use system::{takes_color, text_of};
pub use system::{Palette, SystemColors};

use crate::javascript::number::{byte_of, js_round};
use crate::values::color::space::{from_srgb, luminance, to_srgb, Role, Space, Triple};

const BYTE: f64 = 255.0;
const PAIR: usize = 2;
const HEX: u32 = 16;
// What WCAG adds to both luminances for the light around a screen.
const FLARE: f64 = 0.05;

/// A color in the space it was written in; `None` is a channel that is `none`, or says nothing.
#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct Color {
    space: Space,
    channels: [Option<f64>; 3],
    /// From 0 to 1.
    alpha: Option<f64>,
}

impl Color {
    pub(crate) fn from_srgb(channels: Triple, alpha: f64) -> Self {
        Self {
            space: Space::Srgb,
            channels: channels.map(Some),
            alpha: Some(alpha),
        }
    }

    /// The color of `#rrggbb` or `#rrggbbaa`, in lower case.
    fn from_hex(hex: &str) -> Option<Self> {
        let digits = hex.strip_prefix('#')?;
        let byte = |index: usize| {
            let pair = digits.get(index * PAIR..(index + 1) * PAIR)?;
            u8::from_str_radix(pair, HEX)
                .ok()
                .map(|byte| f64::from(byte) / BYTE)
        };
        let rgb = [byte(0)?, byte(1)?, byte(2)?];
        Some(Self::from_srgb(rgb, byte(rgb.len()).unwrap_or(1.0)))
    }

    fn values(&self) -> Triple {
        self.channels.map(Option::unwrap_or_default)
    }

    fn srgb(&self) -> Triple {
        to_srgb(self.space, self.values())
    }

    /// The color in another space. What it does not say, it does not say there either, and a gray
    /// has no hue.
    fn converted(self, space: Space) -> Self {
        let is_there = self.space == space;
        if is_there {
            return self;
        }

        let values = from_srgb(space, self.srgb());
        let missing: Vec<Role> = self
            .space
            .roles()
            .into_iter()
            .zip(self.channels)
            .filter(|(role, channel)| channel.is_none() && *role != Role::Own)
            .map(|(role, _)| role)
            .collect();
        let is_gray = space.is_gray(values);
        let mut channels = values.map(Some);
        for (channel, role) in channels.iter_mut().zip(space.roles()) {
            let is_powerless = role == Role::Hue && is_gray;
            let is_silent = is_powerless || missing.contains(&role);
            if is_silent {
                *channel = None;
            }
        }

        Self {
            space,
            channels,
            alpha: self.alpha,
        }
    }

    fn with_alpha(self, alpha: Option<f64>) -> Self {
        Self { alpha, ..self }
    }

    /// Black or white, whichever stands out more from it.
    fn contrasting(&self) -> Self {
        let light = luminance(self.srgb().map(|channel| channel.clamp(0.0, 1.0)));
        let on_white = (1.0 + FLARE) / (light + FLARE);
        let on_black = (light + FLARE) / FLARE;
        let is_white = on_white >= on_black;
        let shade = if is_white { 1.0 } else { 0.0 };
        Self::from_srgb([shade; 3], 1.0)
    }

    /// `#rrggbb`, or `#rrggbbaa` when it lets something through: the nearest color a screen shows.
    pub(crate) fn hex(&self) -> String {
        let byte = |share: f64| js_round(share * BYTE).clamp(0.0, BYTE);
        let [red, green, blue] = self
            .srgb()
            .map(|channel| format!("{:02x}", byte_of(byte(channel))));
        let alpha = byte(self.alpha.unwrap_or_default());
        let is_opaque = alpha >= BYTE;
        let suffix = if is_opaque {
            String::new()
        } else {
            format!("{:02x}", byte_of(alpha))
        };
        format!("#{red}{green}{blue}{suffix}")
    }
}
