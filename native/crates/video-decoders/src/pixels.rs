//! Pixel layouts the Windows decoders and the camera share: Media Foundation hands over 32-bit
//! blue-green-red rows, which the web wants as red-green-blue-alpha, top row first.

/// How the pixels of a 32-bit picture lie in memory.
pub struct Layout {
    /// Pixels across.
    pub width: usize,
    /// Pixels down.
    pub height: usize,
    /// Bytes from one row to the next.
    pub pitch: usize,
    /// Whether the first row in memory is the bottom one.
    pub is_bottom_up: bool,
}

const BYTES_PER_PIXEL: usize = 4;

/// Turns blue-green-red-padding pixels into the red-green-blue-opaque rows of the web's
/// `ImageData`, top row first. `None` when `source` is shorter than the layout says.
#[must_use]
pub fn bgrx_to_rgba(source: &[u8], layout: &Layout) -> Option<Vec<u8>> {
    let row_bytes = layout.width.checked_mul(BYTES_PER_PIXEL)?;
    let is_pitch_short = layout.pitch < row_bytes;
    if is_pitch_short {
        return None;
    }
    let mut rows: Vec<&[u8]> = source
        .chunks(layout.pitch)
        .take(layout.height)
        .map(|row| row.get(..row_bytes))
        .collect::<Option<_>>()?;
    let is_cut_short = rows.len() < layout.height;
    if is_cut_short {
        return None;
    }
    if layout.is_bottom_up {
        rows.reverse();
    }
    let mut picture = Vec::with_capacity(row_bytes.checked_mul(layout.height)?);
    for row in rows {
        let (pixels, _) = row.as_chunks::<BYTES_PER_PIXEL>();
        for &[blue, green, red, _] in pixels {
            picture.extend_from_slice(&[red, green, blue, u8::MAX]);
        }
    }
    Some(picture)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn layout(is_bottom_up: bool) -> Layout {
        Layout {
            width: 1,
            height: 2,
            pitch: PITCH,
            is_bottom_up,
        }
    }

    const PITCH: usize = 8;
    // Two rows of one pixel, each followed by padding to the pitch
    const MEMORY: [u8; 16] = [1, 2, 3, 0, 9, 9, 9, 9, 4, 5, 6, 0, 9, 9, 9, 9];

    #[test]
    fn top_down_keeps_row_order_and_swaps_channels() {
        let picture = bgrx_to_rgba(&MEMORY, &layout(false)).unwrap();
        assert_eq!(picture, [3, 2, 1, 255, 6, 5, 4, 255]);
    }

    #[test]
    fn bottom_up_reverses_the_rows() {
        let picture = bgrx_to_rgba(&MEMORY, &layout(true)).unwrap();
        assert_eq!(picture, [6, 5, 4, 255, 3, 2, 1, 255]);
    }

    #[test]
    fn a_short_buffer_is_refused() {
        assert!(bgrx_to_rgba(&MEMORY[..8], &layout(false)).is_none());
    }
}
