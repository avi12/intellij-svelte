//! A color as the host paints it: one signed 32-bit number, alpha in the high byte.

const HEX: u32 = 16;
const OPAQUE: u32 = 0xff;
const ALPHA_SHIFT: u32 = 24;
const RGB_DIGITS: usize = 6;
const RGBA_DIGITS: usize = 8;

/// `#rrggbb` or `#rrggbbaa` as ARGB, `None` for any other text.
pub(crate) fn argb(text: &str) -> Option<i32> {
    let digits = text.strip_prefix('#')?;
    let has_alpha = digits.len() == RGBA_DIGITS;
    let is_color = (digits.len() == RGB_DIGITS || has_alpha) && digits.is_ascii();
    if !is_color {
        return None;
    }

    let (rgb, alpha) = digits.split_at(RGB_DIGITS);
    let rgb = u32::from_str_radix(rgb, HEX).ok()?;
    let alpha = if has_alpha {
        u32::from_str_radix(alpha, HEX).ok()?
    } else {
        OPAQUE
    };
    let bits = (alpha << ALPHA_SHIFT) | rgb;
    Some(i32::from_ne_bytes(bits.to_ne_bytes()))
}

#[cfg(test)]
mod tests {
    use crate::values::color::argb;

    #[test]
    fn puts_alpha_in_the_high_byte() {
        assert_eq!(argb("#ff0000"), Some(-65536));
        assert_eq!(argb("#00000080"), Some(i32::MIN));
        assert_eq!(argb("#12345"), None);
        assert_eq!(argb("red"), None);
    }
}
