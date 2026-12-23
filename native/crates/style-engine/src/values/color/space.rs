//! The color spaces of CSS Color 4, to and from sRGB. Channels of sRGB run from 0 to 1.

mod matrices;

use matrices::{
    A98_TO_LINEAR, LINEAR_TO_A98, LINEAR_TO_LMS, LINEAR_TO_P3, LINEAR_TO_PROPHOTO,
    LINEAR_TO_REC2020, LINEAR_TO_XYZ_D50, LINEAR_TO_XYZ_D65, LMS_TO_LINEAR, LMS_TO_OKLAB,
    OKLAB_TO_LMS, P3_TO_LINEAR, PROPHOTO_TO_LINEAR, REC2020_TO_LINEAR, XYZ_D50_TO_LINEAR,
    XYZ_D65_TO_LINEAR,
};

/// A color space a function or a mix is written in.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Space {
    Srgb,
    SrgbLinear,
    DisplayP3,
    DisplayP3Linear,
    A98Rgb,
    ProphotoRgb,
    Rec2020,
    XyzD50,
    XyzD65,
    Hsl,
    Hwb,
    Lab,
    Lch,
    Oklab,
    Oklch,
}

const SPACES: [(&str, Space); 16] = [
    ("srgb", Space::Srgb),
    ("srgb-linear", Space::SrgbLinear),
    ("display-p3", Space::DisplayP3),
    ("display-p3-linear", Space::DisplayP3Linear),
    ("a98-rgb", Space::A98Rgb),
    ("prophoto-rgb", Space::ProphotoRgb),
    ("rec2020", Space::Rec2020),
    ("xyz", Space::XyzD65),
    ("xyz-d50", Space::XyzD50),
    ("xyz-d65", Space::XyzD65),
    ("hsl", Space::Hsl),
    ("hwb", Space::Hwb),
    ("lab", Space::Lab),
    ("lch", Space::Lch),
    ("oklab", Space::Oklab),
    ("oklch", Space::Oklch),
];

pub(crate) const TURN: f64 = 360.0;

pub(crate) type Triple = [f64; 3];
type Matrix = [Triple; 3];

const A98_GAMMA: f64 = 563.0 / 256.0;
const REC2020_GAMMA: f64 = 2.4;
const PROPHOTO_GAMMA: f64 = 1.8;
const PROPHOTO_SLOPE: f64 = 16.0;
const PROPHOTO_LINEAR_LIMIT: f64 = 1.0 / 32.0;
const D50_WHITE: Triple = [0.964_295_7, 1.0, 0.825_104_6];
const LAB_EPSILON: f64 = 216.0 / 24389.0;
const LAB_KAPPA: f64 = 24389.0 / 27.0;
const SRGB_LINEAR_LIMIT: f64 = 0.040_45;
const SRGB_ENCODED_LIMIT: f64 = 0.003_130_8;
const SRGB_LINEAR_SLOPE: f64 = 12.92;
const SRGB_OFFSET: f64 = 0.055;
const SRGB_SCALE: f64 = 1.055;
const SRGB_GAMMA: f64 = 2.4;
const HUE_SECTORS: f64 = 6.0;
const HUE_SECTOR_DEGREES: f64 = 60.0;
const HSL_STEP_DEGREES: f64 = 30.0;
const HSL_STEPS: f64 = 12.0;
const HSL_OFFSETS: [f64; 3] = [0.0, 8.0, 4.0];
const HSL_LOWER_STEP: f64 = 3.0;
const HSL_UPPER_STEP: f64 = 9.0;
const HSL_BLUE_SECTOR: f64 = 4.0;
const HSL_GREEN_SECTOR: f64 = 2.0;
const HALF: f64 = 0.5;
const LAB_LIGHTNESS_OFFSET: f64 = 16.0;
const LAB_LIGHTNESS_SCALE: f64 = 116.0;
const LAB_RED_SCALE: f64 = 500.0;
const LAB_BLUE_SCALE: f64 = 200.0;
const CUBE: i32 = 3;
// The least a color of each kind must stand out from gray to have a hue.
const GRAY_SATURATION: f64 = 0.001;
const GRAY_CHROMA: f64 = 0.015;
const GRAY_OK_CHROMA: f64 = 0.000_4;

pub(crate) fn space_of(name: &str) -> Option<Space> {
    SPACES
        .iter()
        .find(|(written, _)| *written == name)
        .map(|(_, space)| *space)
}

/// What a channel says, so one that is missing stays missing in another space (CSS Color 4,
/// "Interpolating with Missing Components").
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Role {
    Reds,
    Greens,
    Blues,
    Lightness,
    Colorfulness,
    Hue,
    RedGreen,
    BlueYellow,
    /// White or black in `hwb()`, which no other space has.
    Own,
}

impl Space {
    pub(crate) fn roles(self) -> [Role; 3] {
        match self {
            Self::Srgb
            | Self::SrgbLinear
            | Self::DisplayP3
            | Self::DisplayP3Linear
            | Self::A98Rgb
            | Self::ProphotoRgb
            | Self::Rec2020
            | Self::XyzD50
            | Self::XyzD65 => [Role::Reds, Role::Greens, Role::Blues],
            Self::Hsl => [Role::Hue, Role::Colorfulness, Role::Lightness],
            Self::Hwb => [Role::Hue, Role::Own, Role::Own],
            Self::Lab | Self::Oklab => [Role::Lightness, Role::RedGreen, Role::BlueYellow],
            Self::Lch | Self::Oklch => [Role::Lightness, Role::Colorfulness, Role::Hue],
        }
    }

    /// Which channel is a hue in degrees.
    pub(crate) fn hue_channel(self) -> Option<usize> {
        self.roles().iter().position(|role| *role == Role::Hue)
    }

    /// Whether a color of it has a hue.
    pub(crate) fn is_polar(self) -> bool {
        self.hue_channel().is_some()
    }

    /// Whether a color is a gray, whose hue says nothing.
    pub(crate) fn is_gray(self, [first, second, third]: Triple) -> bool {
        match self {
            Self::Hsl => second <= GRAY_SATURATION,
            Self::Hwb => second + third >= 1.0 - GRAY_SATURATION,
            Self::Lab => second.hypot(third) <= GRAY_CHROMA,
            Self::Oklab => second.hypot(third) <= GRAY_OK_CHROMA,
            Self::Lch => second <= GRAY_CHROMA,
            Self::Oklch => second <= GRAY_OK_CHROMA,
            _ => (first - second).abs().max((second - third).abs()) <= f64::EPSILON,
        }
    }
}

fn apply(matrix: &Matrix, color: Triple) -> Triple {
    matrix.map(|row| {
        row.iter()
            .zip(color)
            .map(|(weight, value)| weight * value)
            .sum()
    })
}

fn linear_of(value: f64) -> f64 {
    let magnitude = value.abs();
    let is_linear_segment = magnitude <= SRGB_LINEAR_LIMIT;
    if is_linear_segment {
        return value / SRGB_LINEAR_SLOPE;
    }

    value.signum() * ((magnitude + SRGB_OFFSET) / SRGB_SCALE).powf(SRGB_GAMMA)
}

fn encoded_of(value: f64) -> f64 {
    let magnitude = value.abs();
    let is_encoded_segment = magnitude <= SRGB_ENCODED_LIMIT;
    if is_encoded_segment {
        return value * SRGB_LINEAR_SLOPE;
    }

    value.signum() * (SRGB_SCALE * magnitude.powf(1.0 / SRGB_GAMMA) - SRGB_OFFSET)
}

// `hue` in degrees, the others from 0 to 1.
fn from_hsl([hue, saturation, lightness]: Triple) -> Triple {
    let amount = saturation * lightness.min(1.0 - lightness);
    HSL_OFFSETS.map(|offset: f64| {
        let hue_step = (offset + hue.rem_euclid(TURN) / HSL_STEP_DEGREES) % HSL_STEPS;
        lightness
            - amount
                * (hue_step - HSL_LOWER_STEP)
                    .min(HSL_UPPER_STEP - hue_step)
                    .clamp(-1.0, 1.0)
    })
}

fn to_hsl([red, green, blue]: Triple) -> Triple {
    let high = red.max(green).max(blue);
    let low = red.min(green).min(blue);
    let spread = high - low;
    let lightness = f64::midpoint(high, low);
    let is_spread_f64_epsilon = spread <= f64::EPSILON;
    if is_spread_f64_epsilon {
        return [0.0, 0.0, lightness];
    }

    let saturation = (high - lightness) / lightness.min(1.0 - lightness);
    let is_high_red = high <= red;
    let is_high_green = high <= green;
    let sector = if is_high_red {
        let is_green_blue = green < blue;
        (green - blue) / spread + if is_green_blue { HUE_SECTORS } else { 0.0 }
    } else if is_high_green {
        (blue - red) / spread + HSL_GREEN_SECTOR
    } else {
        (red - green) / spread + HSL_BLUE_SECTOR
    };
    [sector * HUE_SECTOR_DEGREES, saturation, lightness]
}

fn from_hwb([hue, white, black]: Triple) -> Triple {
    let total = white + black;
    let is_total = total >= 1.0;
    if is_total {
        let gray = white / total;
        return [gray, gray, gray];
    }

    from_hsl([hue, 1.0, HALF]).map(|channel| channel * (1.0 - total) + white)
}

fn from_polar([lightness, chroma, hue]: Triple) -> Triple {
    let angle = hue.to_radians();
    [lightness, chroma * angle.cos(), chroma * angle.sin()]
}

fn to_polar([lightness, green_red, blue_yellow]: Triple) -> Triple {
    let hue = blue_yellow.atan2(green_red).to_degrees().rem_euclid(TURN);
    [lightness, green_red.hypot(blue_yellow), hue]
}

fn from_lab([lightness, green_red, blue_yellow]: Triple) -> Triple {
    let f_y = (lightness + LAB_LIGHTNESS_OFFSET) / LAB_LIGHTNESS_SCALE;
    let f_x = green_red / LAB_RED_SCALE + f_y;
    let f_z = f_y - blue_yellow / LAB_BLUE_SCALE;
    let invert = |root: f64| {
        let cube = root.powi(CUBE);
        let is_cube_lab_epsilon = cube > LAB_EPSILON;
        if is_cube_lab_epsilon {
            cube
        } else {
            (LAB_LIGHTNESS_SCALE * root - LAB_LIGHTNESS_OFFSET) / LAB_KAPPA
        }
    };
    let [red, green, blue] = [invert(f_x), invert(f_y), invert(f_z)];
    let [white_x, white_y, white_z] = D50_WHITE;
    apply(
        &XYZ_D50_TO_LINEAR,
        [red * white_x, green * white_y, blue * white_z],
    )
}

fn to_lab(linear: Triple) -> Triple {
    let [tri_x, tri_y, tri_z] = apply(&LINEAR_TO_XYZ_D50, linear);
    let [white_x, white_y, white_z] = D50_WHITE;
    let compress = |value: f64| {
        let is_value_lab_epsilon = value > LAB_EPSILON;
        if is_value_lab_epsilon {
            value.cbrt()
        } else {
            (LAB_KAPPA * value + LAB_LIGHTNESS_OFFSET) / LAB_LIGHTNESS_SCALE
        }
    };
    let [f_x, f_y, f_z] = [tri_x / white_x, tri_y / white_y, tri_z / white_z].map(compress);
    [
        LAB_LIGHTNESS_SCALE * f_y - LAB_LIGHTNESS_OFFSET,
        LAB_RED_SCALE * (f_x - f_y),
        LAB_BLUE_SCALE * (f_y - f_z),
    ]
}

fn power(value: f64, exponent: f64) -> f64 {
    value.abs().powf(exponent).copysign(value)
}

fn linear_of_prophoto(value: f64) -> f64 {
    let is_linear_segment = value.abs() <= PROPHOTO_LINEAR_LIMIT;
    if is_linear_segment {
        value / PROPHOTO_SLOPE
    } else {
        power(value, PROPHOTO_GAMMA)
    }
}

fn prophoto_of(value: f64) -> f64 {
    let is_linear_segment = value.abs() <= PROPHOTO_LINEAR_LIMIT / PROPHOTO_SLOPE;
    if is_linear_segment {
        value * PROPHOTO_SLOPE
    } else {
        power(value, 1.0 / PROPHOTO_GAMMA)
    }
}

/// The sRGB of a color of `space`; a channel out of 0 to 1 is a color sRGB cannot show.
pub(crate) fn to_srgb(space: Space, color: Triple) -> Triple {
    let from_linear = |linear: Triple| linear.map(encoded_of);
    let from_oklab = |oklab: Triple| {
        let lms = apply(&OKLAB_TO_LMS, oklab).map(|value| value.powi(CUBE));
        from_linear(apply(&LMS_TO_LINEAR, lms))
    };
    let from_matrix = |matrix: &Matrix, linear: Triple| from_linear(apply(matrix, linear));
    match space {
        Space::Srgb => color,
        Space::SrgbLinear => from_linear(color),
        Space::DisplayP3 => from_matrix(&P3_TO_LINEAR, color.map(linear_of)),
        Space::DisplayP3Linear => from_matrix(&P3_TO_LINEAR, color),
        Space::A98Rgb => from_matrix(
            &A98_TO_LINEAR,
            color.map(|channel| power(channel, A98_GAMMA)),
        ),
        Space::ProphotoRgb => from_matrix(&PROPHOTO_TO_LINEAR, color.map(linear_of_prophoto)),
        Space::Rec2020 => from_matrix(
            &REC2020_TO_LINEAR,
            color.map(|channel| power(channel, REC2020_GAMMA)),
        ),
        Space::XyzD50 => from_matrix(&XYZ_D50_TO_LINEAR, color),
        Space::XyzD65 => from_matrix(&XYZ_D65_TO_LINEAR, color),
        Space::Hsl => from_hsl(color),
        Space::Hwb => from_hwb(color),
        Space::Lab => from_linear(from_lab(color)),
        Space::Lch => from_linear(from_lab(from_polar(color))),
        Space::Oklab => from_oklab(color),
        Space::Oklch => from_oklab(from_polar(color)),
    }
}

/// An sRGB color in `space`.
pub(crate) fn from_srgb(space: Space, color: Triple) -> Triple {
    let linear = color.map(linear_of);
    let oklab = || apply(&LMS_TO_OKLAB, apply(&LINEAR_TO_LMS, linear).map(f64::cbrt));
    match space {
        Space::Srgb => color,
        Space::SrgbLinear => linear,
        Space::DisplayP3 => apply(&LINEAR_TO_P3, linear).map(encoded_of),
        Space::DisplayP3Linear => apply(&LINEAR_TO_P3, linear),
        Space::A98Rgb => {
            apply(&LINEAR_TO_A98, linear).map(|channel| power(channel, 1.0 / A98_GAMMA))
        }
        Space::ProphotoRgb => apply(&LINEAR_TO_PROPHOTO, linear).map(prophoto_of),
        Space::Rec2020 => {
            apply(&LINEAR_TO_REC2020, linear).map(|channel| power(channel, 1.0 / REC2020_GAMMA))
        }
        Space::XyzD50 => apply(&LINEAR_TO_XYZ_D50, linear),
        Space::XyzD65 => apply(&LINEAR_TO_XYZ_D65, linear),
        Space::Hsl => to_hsl(color),
        Space::Hwb => {
            let [hue, _, _] = to_hsl(color);
            let [red, green, blue] = color;
            [
                hue,
                red.min(green).min(blue),
                1.0 - red.max(green).max(blue),
            ]
        }
        Space::Lab => to_lab(linear),
        Space::Lch => to_polar(to_lab(linear)),
        Space::Oklab => oklab(),
        Space::Oklch => to_polar(oklab()),
    }
}

/// The light a color gives off, from 0 to 1 (WCAG's relative luminance).
pub(crate) fn luminance(srgb: Triple) -> f64 {
    let [_, light, _] = apply(&LINEAR_TO_XYZ_D65, srgb.map(linear_of));
    light
}
