//! The colors between two stops of a gradient, where Java's own straight line through sRGB would
//! not give them: in another color space, or between two opacities.

use crate::values::color::{argb, color_of, Interpolation};

/// How many colors stand between two stops; the host draws straight lines between them.
const STEPS: u16 = 15;

/// The colors between two, evenly spaced; empty when a straight line through sRGB is right.
pub(crate) fn between(first: &str, second: &str, how: Interpolation) -> Option<Vec<i32>> {
    let (first, second) = (color_of(first)?, color_of(second)?);
    if how.is_straight(&first, &second) {
        return Some(Vec::new());
    }

    (1..=STEPS)
        .map(|i_step| {
            let share = f64::from(i_step) / f64::from(STEPS + 1);
            argb(&how.blend(first, second, share).hex())
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn halfway(first: &str, second: &str, words: &str) -> String {
        let words: Vec<String> = words.split(' ').map(str::to_owned).collect();
        let (how, _) = Interpolation::read(&words).unwrap();
        let colors = between(first, second, how).unwrap();
        format!("{:08x}", colors[7])
    }

    #[test]
    fn goes_round_the_hue_circle_as_asked() {
        assert_eq!(halfway("#ff0000", "#0000ff", "hsl"), "ffff00ff");
        assert_eq!(halfway("#ff0000", "#0000ff", "hsl longer hue"), "ff00ff00");
        assert_eq!(
            halfway("#ff0000", "#0000ff", "hsl increasing hue"),
            "ff00ff00"
        );
        assert_eq!(
            halfway("#ff0000", "#0000ff", "hsl decreasing hue"),
            "ffff00ff"
        );
        assert_eq!(halfway("#ffffff", "#000000", "oklab"), "ff636363");
    }

    #[test]
    fn a_clear_color_adds_none_of_its_own() {
        assert_eq!(halfway("#ff0000", "#00000000", "srgb"), "80ff0000");
        assert_eq!(
            between("#ff0000", "#00ff00", Interpolation::LEGACY),
            Some(Vec::new())
        );
    }

    #[test]
    fn a_hue_method_needs_a_space_with_a_hue() {
        let words: Vec<String> = ["oklab", "longer", "hue"].map(str::to_owned).to_vec();
        assert_eq!(Interpolation::read(&words), None);
    }
}
