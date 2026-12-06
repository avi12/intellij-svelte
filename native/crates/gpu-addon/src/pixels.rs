//! Pixels of a picture in the texel format of a texture, for `copyExternalImageToTexture`.

use rayon::prelude::*;

use crate::error::{GpuError, GpuResult};

/// A picture this many pixels or larger is converted row by row on every core.
const PARALLEL_PIXELS: usize = 1 << 16;
const CHANNELS_PER_PIXEL: usize = 4;
const BYTE_MAX: f32 = 255.0;
const PACKED_BYTES: usize = 4;
const F32_BYTES: usize = 4;
const RGB10_MAX: u32 = 1023;
const ALPHA2_MAX: u32 = 3;
const BYTE_RANGE: u32 = 255;
const RGB10_GREEN_AT: u32 = 10;
const RGB10_BLUE_AT: u32 = 20;
const RGB10_ALPHA_AT: u32 = 30;

#[derive(Clone, Copy, PartialEq, Eq)]
enum Component {
    Unorm8,
    Float16,
    Float32,
}

/// How a texture stores a texel: which channels, in which order, in which type.
#[derive(Clone, Copy)]
pub(crate) struct Layout {
    count: usize,
    component: Component,
    is_bgra: bool,
    is_packed: bool,
}

impl Layout {
    const fn new(count: usize, component: Component) -> Self {
        Self {
            count,
            component,
            is_bgra: false,
            is_packed: false,
        }
    }

    /// The layout of a format `copyExternalImageToTexture` may write, which is the web's list.
    pub(crate) fn for_format(format: wgpu::TextureFormat) -> Option<Self> {
        use wgpu::TextureFormat as Format;
        Some(match format {
            Format::R8Unorm => Self::new(1, Component::Unorm8),
            Format::Rg8Unorm => Self::new(2, Component::Unorm8),
            Format::Rgba8Unorm | Format::Rgba8UnormSrgb => {
                Self::new(CHANNELS_PER_PIXEL, Component::Unorm8)
            }
            Format::Bgra8Unorm | Format::Bgra8UnormSrgb => Self {
                is_bgra: true,
                ..Self::new(CHANNELS_PER_PIXEL, Component::Unorm8)
            },
            Format::Rgb10a2Unorm => Self {
                is_packed: true,
                ..Self::new(CHANNELS_PER_PIXEL, Component::Unorm8)
            },
            Format::R16Float => Self::new(1, Component::Float16),
            Format::Rg16Float => Self::new(2, Component::Float16),
            Format::Rgba16Float => Self::new(CHANNELS_PER_PIXEL, Component::Float16),
            Format::R32Float => Self::new(1, Component::Float32),
            Format::Rg32Float => Self::new(2, Component::Float32),
            Format::Rgba32Float => Self::new(CHANNELS_PER_PIXEL, Component::Float32),
            _ => return None,
        })
    }

    /// Bytes of one texel.
    pub(crate) fn texel_bytes(self) -> usize {
        if self.is_packed {
            return PACKED_BYTES;
        }

        self.count
            * match self.component {
                Component::Unorm8 => 1,
                Component::Float16 => 2,
                Component::Float32 => F32_BYTES,
            }
    }
}

/// The part of a picture to copy and how.
pub(crate) struct Copy {
    pub(crate) layout: Layout,
    pub(crate) is_premultiplied: bool,
    pub(crate) is_flipped: bool,
    /// The picture's width in pixels.
    pub(crate) width: usize,
    pub(crate) left: usize,
    pub(crate) top: usize,
    pub(crate) columns: usize,
    pub(crate) rows: usize,
}

fn premultiply(channel: u8, alpha: u8) -> u8 {
    let product = u32::from(channel) * u32::from(alpha);
    // Rounded division by 255, which fits a byte
    u8::try_from((product + BYTE_RANGE / 2) / BYTE_RANGE).unwrap_or(u8::MAX)
}

/// The pixel's channels in the texture's order, premultiplied when the texture wants it.
fn ordered(pixel: [u8; 4], copy: &Copy) -> [u8; 4] {
    let [red, green, blue, alpha] = pixel;
    let (red, green, blue) = if copy.is_premultiplied {
        (
            premultiply(red, alpha),
            premultiply(green, alpha),
            premultiply(blue, alpha),
        )
    } else {
        (red, green, blue)
    };
    if copy.layout.is_bgra {
        [blue, green, red, alpha]
    } else {
        [red, green, blue, alpha]
    }
}

fn unit(channel: u8) -> f32 {
    f32::from(channel) / BYTE_MAX
}

fn scaled(channel: u8, max: u32) -> u32 {
    (u32::from(channel) * max + BYTE_RANGE / 2) / BYTE_RANGE
}

fn encode(channels: [u8; 4], layout: Layout, texel: &mut [u8]) {
    if layout.is_packed {
        let [red, green, blue, alpha] = channels;
        let packed = scaled(red, RGB10_MAX)
            | scaled(green, RGB10_MAX) << RGB10_GREEN_AT
            | scaled(blue, RGB10_MAX) << RGB10_BLUE_AT
            | scaled(alpha, ALPHA2_MAX) << RGB10_ALPHA_AT;
        texel.copy_from_slice(&packed.to_le_bytes());
        return;
    }

    let used = channels.iter().take(layout.count);
    match layout.component {
        Component::Unorm8 => {
            for (slot, &channel) in texel.iter_mut().zip(used) {
                *slot = channel;
            }
        }
        Component::Float16 => {
            for (slot, &channel) in texel.as_chunks_mut::<2>().0.iter_mut().zip(used) {
                *slot = half::f16::from_f32(unit(channel)).to_le_bytes();
            }
        }
        Component::Float32 => {
            for (slot, &channel) in texel.as_chunks_mut::<F32_BYTES>().0.iter_mut().zip(used) {
                *slot = unit(channel).to_le_bytes();
            }
        }
    }
}

fn row(copy: &Copy, source: &[u8], target: &mut [u8]) {
    let (pixels, _) = source.as_chunks::<CHANNELS_PER_PIXEL>();
    for (texel, &pixel) in target
        .chunks_exact_mut(copy.layout.texel_bytes())
        .zip(pixels)
    {
        encode(ordered(pixel, copy), copy.layout, texel);
    }
}

/// The picture's `columns` by `rows` pixels from (`left`, `top`) as tightly packed texels.
pub(crate) fn convert(copy: &Copy, pixels: &[u8]) -> GpuResult<Vec<u8>> {
    let stride = copy.width * CHANNELS_PER_PIXEL;
    let is_inside =
        copy.left + copy.columns <= copy.width && (copy.top + copy.rows) * stride <= pixels.len();
    if !is_inside {
        return Err(GpuError::operation(
            "the part to copy is outside of the picture",
        ));
    }

    let line = copy.columns * copy.layout.texel_bytes();
    let mut texels = vec![0; line * copy.rows];
    let source_row = |i_row: usize| {
        let picture_row = if copy.is_flipped {
            copy.rows - 1 - i_row
        } else {
            i_row
        };
        let start = (copy.top + picture_row) * stride + copy.left * CHANNELS_PER_PIXEL;
        pixels
            .get(start..start + copy.columns * CHANNELS_PER_PIXEL)
            .unwrap_or_default()
    };
    let is_empty = line == 0;
    if is_empty {
        return Ok(texels);
    }

    let is_large = copy.columns * copy.rows >= PARALLEL_PIXELS;
    if is_large {
        texels
            .par_chunks_exact_mut(line)
            .enumerate()
            .for_each(|(i_row, target)| row(copy, source_row(i_row), target));
    } else {
        for (i_row, target) in texels.chunks_exact_mut(line).enumerate() {
            row(copy, source_row(i_row), target);
        }
    }

    Ok(texels)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn copy(format: wgpu::TextureFormat) -> Copy {
        Copy {
            layout: Layout::for_format(format).expect("a format of the web's list"),
            is_premultiplied: false,
            is_flipped: false,
            width: 2,
            left: 0,
            top: 0,
            columns: 2,
            rows: 2,
        }
    }

    const PICTURE: [u8; 16] = [
        255, 0, 0, 255, 0, 255, 0, 128, //
        0, 0, 255, 255, 10, 20, 30, 40,
    ];

    #[test]
    fn rgba_is_copied_as_it_is_and_bgra_swaps_red_and_blue() {
        let same = convert(&copy(wgpu::TextureFormat::Rgba8Unorm), &PICTURE).unwrap();
        assert_eq!(same, PICTURE);
        let swapped = convert(&copy(wgpu::TextureFormat::Bgra8Unorm), &PICTURE).unwrap();
        assert_eq!(swapped.get(..4), Some(&[0, 0, 255, 255][..]));
    }

    #[test]
    fn flipping_reverses_the_rows_and_a_rectangle_picks_its_part() {
        let mut flipped = copy(wgpu::TextureFormat::Rgba8Unorm);
        flipped.is_flipped = true;
        let out = convert(&flipped, &PICTURE).unwrap();
        assert_eq!(out.get(..4), Some(&[0, 0, 255, 255][..]));

        let mut part = copy(wgpu::TextureFormat::R8Unorm);
        part.left = 1;
        part.columns = 1;
        assert_eq!(convert(&part, &PICTURE).unwrap(), [0, 10]);
    }

    #[test]
    fn premultiplying_scales_the_colour_by_the_alpha() {
        let mut half_alpha = copy(wgpu::TextureFormat::Rgba8Unorm);
        half_alpha.is_premultiplied = true;
        let out = convert(&half_alpha, &PICTURE).unwrap();
        assert_eq!(out.get(4..8), Some(&[0, 128, 0, 128][..]));
    }

    #[test]
    fn floats_and_packed_texels_have_their_width() {
        let floats = convert(&copy(wgpu::TextureFormat::Rgba32Float), &PICTURE).unwrap();
        assert_eq!(floats.len(), 2 * 2 * 16);
        assert_eq!(floats.get(..4), Some(&1.0_f32.to_le_bytes()[..]));
        let halves = convert(&copy(wgpu::TextureFormat::Rg16Float), &PICTURE).unwrap();
        assert_eq!(halves.get(..2), Some(&half::f16::ONE.to_le_bytes()[..]));
        let packed = convert(&copy(wgpu::TextureFormat::Rgb10a2Unorm), &PICTURE).unwrap();
        assert_eq!(
            packed.get(..4),
            Some(&(1023_u32 | 3 << 30).to_le_bytes()[..])
        );
    }

    #[test]
    fn a_part_outside_of_the_picture_is_an_error() {
        let mut outside = copy(wgpu::TextureFormat::Rgba8Unorm);
        outside.columns = 2 + 1;
        assert!(convert(&outside, &PICTURE).is_err());
    }

    #[test]
    fn only_the_formats_of_the_web_are_taken() {
        assert!(Layout::for_format(wgpu::TextureFormat::Depth32Float).is_none());
    }
}
