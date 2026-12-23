//! What a media query asks, and the host's report of it, validated on the way in as the
//! TypeScript `environmentSchema` does.

use std::collections::HashMap;
use std::sync::Arc;

use serde::Deserialize;

use crate::model::schema::{Name, Positive};
use crate::values::units::{FontMeasures, Fonts};
use crate::values::SystemColors;

/// The size of a surface the host has not reported yet.
pub const UNKNOWN_SIZE: f64 = f64::INFINITY;

const DEFAULT_COLOR_BITS: u32 = 8;

// A closed set of CSS keywords: the one list the host's report, and a feature's answer, read.
macro_rules! keywords {
    ($(#[$doc:meta])* $name:ident { $first:ident = $first_word:literal, $($variant:ident = $word:literal),+ }) => {
        $(#[$doc])*
        #[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Deserialize)]
        pub enum $name {
            #[doc = $first_word]
            #[default]
            #[serde(rename = $first_word)]
            $first,
            $(
                #[doc = $word]
                #[serde(rename = $word)]
                $variant,
            )+
        }

        impl $name {
            /// The CSS keyword.
            pub fn keyword(self) -> &'static str {
                match self {
                    Self::$first => $first_word,
                    $(Self::$variant => $word,)+
                }
            }
        }
    };
}

keywords!(
    /// `prefers-reduced-motion` and `prefers-reduced-transparency`.
    Reduction { NoPreference = "no-preference", Reduce = "reduce" }
);
keywords!(
    /// `prefers-contrast`.
    Contrast { NoPreference = "no-preference", More = "more", Less = "less", Custom = "custom" }
);
keywords!(
    /// `forced-colors`.
    ForcedColors { None = "none", Active = "active" }
);
keywords!(
    /// `inverted-colors`.
    InvertedColors { None = "none", Inverted = "inverted" }
);
keywords!(
    /// `hover` and `any-hover`.
    Hover { Hover = "hover", None = "none" }
);
keywords!(
    /// `pointer` and `any-pointer`.
    Pointer { Fine = "fine", Coarse = "coarse", None = "none" }
);
keywords!(
    /// `update`.
    Update { Fast = "fast", Slow = "slow", None = "none" }
);
keywords!(
    /// `scripting`.
    Scripting { Enabled = "enabled", InitialOnly = "initial-only", None = "none" }
);
keywords!(
    /// `display-mode`.
    DisplayMode {
        Standalone = "standalone",
        Browser = "browser",
        MinimalUi = "minimal-ui",
        Fullscreen = "fullscreen"
    }
);

/// What the IDE reports; a `None` is a feature the platform cannot answer.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct HostEnvironment {
    /// `prefers-reduced-motion`.
    pub reduced_motion: Option<Reduction>,
    /// `prefers-contrast`.
    pub contrast: Option<Contrast>,
    /// `prefers-reduced-transparency`.
    pub reduced_transparency: Option<Reduction>,
    /// `forced-colors`.
    pub forced_colors: Option<ForcedColors>,
    /// Device pixels per CSS pixel.
    pub scale: Positive,
    /// `hover`.
    pub hover: Option<Hover>,
    /// `any-hover`.
    pub any_hover: Option<Hover>,
    /// `pointer`.
    pub pointer: Option<Pointer>,
    /// `any-pointer`.
    pub any_pointer: Option<Pointer>,
    /// `update`.
    pub update: Option<Update>,
    /// `scripting`.
    pub scripting: Option<Scripting>,
    /// `display-mode`.
    pub display_mode: Option<DisplayMode>,
    /// The IDE's UI language, which no media query reads.
    pub locale: Name,
    /// Bits per colour channel.
    pub color_bits: Option<u32>,
    /// The system colors of CSS in the IDE's theme, as hex by name; an older host does not say.
    pub system_colors: Option<HashMap<String, String>>,
    /// How large the parts of the IDE's fonts are, by family; an older host does not say.
    pub fonts: Option<HashMap<String, FontMeasures>>,
    /// `inverted-colors`; a host of before this field does not say.
    #[serde(default)]
    pub inverted_colors: Option<InvertedColors>,
    /// The width of the screen in CSS pixels, for `device-width`.
    #[serde(default)]
    pub screen_width: Option<Positive>,
    /// The height of the screen in CSS pixels, for `device-height`.
    #[serde(default)]
    pub screen_height: Option<Positive>,
}

/// Everything a media feature reads.
#[derive(Debug, Clone, PartialEq)]
pub struct Environment {
    /// Whether the IDE's theme is dark.
    pub is_dark: bool,
    /// The surface's width in CSS pixels.
    pub width: f64,
    /// The surface's height in CSS pixels.
    pub height: f64,
    /// `prefers-reduced-motion`.
    pub motion: Reduction,
    /// `prefers-contrast`.
    pub contrast: Contrast,
    /// `prefers-reduced-transparency`.
    pub transparency: Reduction,
    /// `forced-colors`.
    pub forced_colors: ForcedColors,
    /// Device pixels per CSS pixel.
    pub scale: f64,
    /// `hover`.
    pub hover: Hover,
    /// `any-hover`.
    pub any_hover: Hover,
    /// `pointer`.
    pub pointer: Pointer,
    /// `any-pointer`.
    pub any_pointer: Pointer,
    /// `update`.
    pub update: Update,
    /// `scripting`.
    pub scripting: Scripting,
    /// `display-mode`.
    pub display_mode: DisplayMode,
    /// Bits per colour channel.
    pub color_bits: u32,
    /// The system colors of CSS in the IDE's theme.
    pub system_colors: Arc<SystemColors>,
    /// How large the parts of the IDE's fonts are.
    pub fonts: Arc<Fonts>,
    /// What makes `random()` draw other numbers in one run of the IDE than in the next.
    pub random_seed: u64,
    /// `inverted-colors`.
    pub inverted_colors: InvertedColors,
    /// The width of the screen in CSS pixels.
    pub screen_width: f64,
    /// The height of the screen in CSS pixels.
    pub screen_height: f64,
    /// The features the host cannot answer; a query on one matches nothing.
    pub unknown: Vec<&'static str>,
}

impl Default for Environment {
    fn default() -> Self {
        Self {
            is_dark: false,
            width: UNKNOWN_SIZE,
            height: UNKNOWN_SIZE,
            motion: Reduction::default(),
            contrast: Contrast::default(),
            transparency: Reduction::default(),
            forced_colors: ForcedColors::default(),
            scale: 1.0,
            hover: Hover::default(),
            any_hover: Hover::default(),
            pointer: Pointer::default(),
            any_pointer: Pointer::default(),
            update: Update::default(),
            scripting: Scripting::default(),
            display_mode: DisplayMode::default(),
            color_bits: DEFAULT_COLOR_BITS,
            system_colors: Arc::default(),
            fonts: Arc::default(),
            random_seed: 0,
            inverted_colors: InvertedColors::default(),
            screen_width: UNKNOWN_SIZE,
            screen_height: UNKNOWN_SIZE,
            unknown: Vec::new(),
        }
    }
}

// The reported value, or the default with the feature remembered as unanswerable.
fn ask<T: Default>(unknown: &mut Vec<&'static str>, value: Option<T>, name: &'static str) -> T {
    value.unwrap_or_else(|| {
        unknown.push(name);
        T::default()
    })
}

impl Environment {
    /// Takes the host's report; the theme and the sizes stay as they are.
    pub fn apply_host(&mut self, host: &HostEnvironment) {
        let mut unknown = Vec::new();
        let missing = &mut unknown;
        self.motion = ask(missing, host.reduced_motion, "prefers-reduced-motion");
        self.transparency = ask(
            missing,
            host.reduced_transparency,
            "prefers-reduced-transparency",
        );
        self.contrast = ask(missing, host.contrast, "prefers-contrast");
        self.forced_colors = ask(missing, host.forced_colors, "forced-colors");
        self.scale = host.scale.get();
        self.hover = ask(missing, host.hover, "hover");
        self.any_hover = ask(missing, host.any_hover, "any-hover");
        self.pointer = ask(missing, host.pointer, "pointer");
        self.any_pointer = ask(missing, host.any_pointer, "any-pointer");
        self.update = ask(missing, host.update, "update");
        self.scripting = ask(missing, host.scripting, "scripting");
        self.display_mode = ask(missing, host.display_mode, "display-mode");
        self.color_bits = host.color_bits.unwrap_or_else(|| {
            missing.push("color");
            DEFAULT_COLOR_BITS
        });
        self.system_colors = Arc::new(SystemColors::new(
            host.system_colors.clone().unwrap_or_default(),
        ));
        self.inverted_colors = ask(missing, host.inverted_colors, "inverted-colors");
        let side = |found: Option<Positive>| found.map_or(UNKNOWN_SIZE, Positive::get);
        self.screen_width = side(host.screen_width);
        self.screen_height = side(host.screen_height);
        let has_width = host.screen_width.is_some();
        let has_height = host.screen_height.is_some();
        for (name, is_known) in [
            ("device-width", has_width),
            ("device-height", has_height),
            ("device-aspect-ratio", has_width && has_height),
        ] {
            if !is_known {
                unknown.push(name);
            }
        }

        self.fonts = Arc::new(Fonts::new(host.fonts.clone().unwrap_or_default()));
        self.unknown = unknown;
    }
}
