//! The color spaces of CSS Color 4, to and from sRGB. Channels of sRGB run from 0 to 1.

/// A color space a function or a mix is written in.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Space {
    Srgb,
    SrgbLinear,
    DisplayP3,
    Hsl,
    Hwb,
    Lab,
    Lch,
    Oklab,
    Oklch,
}

const SPACES: [(&str, Space); 9] = [
    ("srgb", Space::Srgb),
    ("srgb-linear", Space::SrgbLinear),
    ("display-p3", Space::DisplayP3),
    ("hsl", Space::Hsl),
    ("hwb", Space::Hwb),
    ("lab", Space::Lab),
    ("lch", Space::Lch),
    ("oklab", Space::Oklab),
    ("oklch", Space::Oklch),
];

const TURN: f64 = 360.0;

type Triple = [f64; 3];
type Matrix = [Triple; 3];

const OKLAB_TO_LMS: Matrix = [
    [1.0, 0.396_337_777_4, 0.215_803_757_3],
    [1.0, -0.105_561_345_8, -0.063_854_172_8],
    [1.0, -0.089_484_177_5, -1.291_485_548],
];
const LMS_TO_LINEAR: Matrix = [
    [4.076_741_662_1, -3.307_711_591_3, 0.230_969_929_2],
    [-1.268_438_004_6, 2.609_757_401_1, -0.341_319_396_5],
    [-0.004_196_086_3, -0.703_418_614_7, 1.707_614_701],
];
const LINEAR_TO_LMS: Matrix = [
    [0.412_221_470_8, 0.536_332_536_3, 0.051_445_992_9],
    [0.211_903_498_2, 0.680_699_545_1, 0.107_396_956_6],
    [0.088_302_461_9, 0.281_718_837_6, 0.629_978_700_5],
];
const LMS_TO_OKLAB: Matrix = [
    [0.210_454_255_3, 0.793_617_785, -0.004_072_046_8],
    [1.977_998_495_1, -2.428_592_205, 0.450_593_709_9],
    [0.025_904_037_1, 0.782_771_766_2, -0.808_675_766],
];
// CIE XYZ at D50, adapted to sRGB's D65 in one step.
const XYZ_D50_TO_LINEAR: Matrix = [
    [3.134_135_9, -1.617_386_3, -0.490_662_2],
    [-0.978_795_5, 1.916_254_6, 0.033_442_7],
    [0.071_955_4, -0.228_976_8, 1.405_386],
];
const LINEAR_TO_XYZ_D50: Matrix = [
    [0.436_065_7, 0.385_151_5, 0.143_078_4],
    [0.222_493_2, 0.716_887, 0.060_619_8],
    [0.013_923_9, 0.097_081_3, 0.714_173_3],
];
const P3_TO_LINEAR: Matrix = [
    [1.224_940_2, -0.224_940_2, 0.0],
    [-0.042_056_9, 1.042_056_9, 0.0],
    [-0.019_637_6, -0.078_636_1, 1.098_273_7],
];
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

pub(crate) fn space_of(name: &str) -> Option<Space> {
    SPACES
        .iter()
        .find(|(written, _)| *written == name)
        .map(|(_, space)| *space)
}

impl Space {
    /// Which channel is a hue in degrees.
    pub(crate) fn hue_channel(self) -> Option<usize> {
        match self {
            Self::Hsl | Self::Hwb => Some(0),
            Self::Lch | Self::Oklch => Some(2),
            _ => None,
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

/// The sRGB of a color of `space`, clipped to what sRGB can show.
pub(crate) fn to_srgb(space: Space, color: Triple) -> Triple {
    let from_linear = |linear: Triple| linear.map(encoded_of);
    let from_oklab = |oklab: Triple| {
        let lms = apply(&OKLAB_TO_LMS, oklab).map(|value| value.powi(CUBE));
        from_linear(apply(&LMS_TO_LINEAR, lms))
    };
    let srgb = match space {
        Space::Srgb => color,
        Space::SrgbLinear => from_linear(color),
        Space::DisplayP3 => from_linear(apply(&P3_TO_LINEAR, color.map(linear_of))),
        Space::Hsl => from_hsl(color),
        Space::Hwb => from_hwb(color),
        Space::Lab => from_linear(from_lab(color)),
        Space::Lch => from_linear(from_lab(from_polar(color))),
        Space::Oklab => from_oklab(color),
        Space::Oklch => from_oklab(from_polar(color)),
    };
    srgb.map(|channel| channel.clamp(0.0, 1.0))
}

/// An sRGB color in `space`.
pub(crate) fn from_srgb(space: Space, color: Triple) -> Triple {
    let linear = color.map(linear_of);
    let oklab = || apply(&LMS_TO_OKLAB, apply(&LINEAR_TO_LMS, linear).map(f64::cbrt));
    match space {
        // A mix is not written in Display P3; the nearest is sRGB itself.
        Space::Srgb | Space::DisplayP3 => color,
        Space::SrgbLinear => linear,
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
