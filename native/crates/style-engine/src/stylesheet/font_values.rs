//! `@font-feature-values` and `@font-palette-values`: names a stylesheet gives to what a family
//! only knows by numbers.

use crate::javascript::number::js_trim;
use crate::stylesheet::declarations::parse_declarations;
use crate::values::{alternate_of, color_number, split_value, string_or_name, top_level_arguments};

const FEATURE_KINDS: [&str; 7] = [
    "stylistic",
    "historical-forms",
    "styleset",
    "character-variant",
    "swash",
    "ornaments",
    "annotation",
];

/// The numbers of a name of one kind, for one family.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FeatureValue {
    /// The family, lower case.
    pub family: String,
    /// The block it is in, without its `@`.
    pub kind: String,
    /// The name, which has a case.
    pub name: String,
    /// The numbers.
    pub numbers: Vec<u32>,
}

/// Which of a font's own palettes one starts from.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum BasePalette {
    /// By its place in the font.
    Index(u32),
    /// The first the font marks for this ground: `light` or `dark`.
    Ground(String),
}

/// An `@font-palette-values`.
#[derive(Debug, Clone, PartialEq)]
pub struct FontPalette {
    /// `--name`.
    pub name: String,
    /// The families, lower case.
    pub families: Vec<String>,
    /// `base-palette`.
    pub base: BasePalette,
    /// `override-colors`: the place of each color, and the color as ARGB.
    pub colors: Vec<(u32, f64)>,
}

fn families_of(list: &str) -> Vec<String> {
    top_level_arguments(list)
        .into_iter()
        .map(|family| string_or_name(family).unwrap_or_else(|| family.to_owned()))
        .map(|family| family.to_lowercase())
        .collect()
}

/// Reads the blocks of an `@font-feature-values`, with what is wrong with any.
pub(crate) fn read_feature_values(families: &str, body: &str) -> (Vec<FeatureValue>, Vec<String>) {
    let families = families_of(families);
    let (mut found, mut wrong) = (Vec::new(), Vec::new());
    for block in body.split('}') {
        let Some((kind, inside)) = block.split_once('{') else {
            continue;
        };
        let written = js_trim(kind);
        let kind = written.trim_start_matches('@').to_lowercase();
        if !FEATURE_KINDS.contains(&kind.as_str()) {
            wrong.push(format!("\"{written}\" is no kind of feature"));
            continue;
        }

        for declaration in parse_declarations(inside) {
            let numbers: Option<Vec<u32>> = declaration
                .value
                .split_whitespace()
                .map(|number| number.parse().ok())
                .collect();
            let Some(numbers) = numbers.filter(|numbers| !numbers.is_empty()) else {
                wrong.push(format!(
                    "\"{}: {}\" is not numbers of features",
                    declaration.property, declaration.value
                ));
                continue;
            };

            found.extend(families.iter().map(|family| FeatureValue {
                family: family.clone(),
                kind: kind.clone(),
                name: declaration.property.clone(),
                numbers: numbers.clone(),
            }));
        }
    }

    (found, wrong)
}

/// Reads an `@font-palette-values`, or why it is skipped.
pub(crate) fn read_font_palette(name: &str, body: &str) -> Result<FontPalette, String> {
    let name = js_trim(name);
    if !name.starts_with("--") {
        return Err("its name starts with two dashes".to_owned());
    }

    let mut palette = FontPalette {
        name: name.to_owned(),
        families: Vec::new(),
        base: BasePalette::Index(0),
        colors: Vec::new(),
    };
    for declaration in parse_declarations(body) {
        let value = js_trim(&declaration.value);
        let read = match declaration.property.as_str() {
            "font-family" => {
                palette.families = families_of(value);
                Some(())
            }
            "base-palette" if matches!(value, "light" | "dark") => {
                palette.base = BasePalette::Ground(value.to_owned());
                Some(())
            }
            "base-palette" => value
                .parse()
                .ok()
                .map(|index| palette.base = BasePalette::Index(index)),
            "override-colors" => colors_of(value).map(|colors| palette.colors = colors),
            _ => None,
        };
        if read.is_none() {
            return Err(format!(
                "\"{}: {value}\" is not a descriptor it reads",
                declaration.property
            ));
        }
    }

    if palette.families.is_empty() {
        return Err("it needs the font-family it is for".to_owned());
    }

    Ok(palette)
}

fn colors_of(value: &str) -> Option<Vec<(u32, f64)>> {
    top_level_arguments(value)
        .into_iter()
        .map(|item| {
            let parts = split_value(item);
            let [place, color] = parts.as_slice() else {
                return None;
            };
            Some((place.parse().ok()?, color_number(color)?))
        })
        .collect()
}

// `ss` or `cv` and a number of two digits.
fn numbered(tag: &str, number: u32, value: u32) -> String {
    format!("{tag}{number:02}={value}")
}

/// The features an item of `font-variant-alternates` stands for in one of the families; none for a
/// name no `@font-feature-values` gives.
pub(crate) fn features_of(item: &str, families: &[String], values: &[FeatureValue]) -> Vec<String> {
    let Some((kind, names)) = alternate_of(item) else {
        // The one word that is no function: `historical-forms`.
        return vec!["hist=1".to_owned()];
    };

    let numbers_of = |name: &str| {
        let own = values.iter().rev().find(|value| {
            value.kind == kind && value.name == name && families.contains(&value.family)
        })?;
        Some(own.numbers.as_slice())
    };
    top_level_arguments(names)
        .into_iter()
        .filter_map(numbers_of)
        .flat_map(|numbers| {
            let first = numbers.first().copied().unwrap_or(1);
            match kind {
                "styleset" => numbers.iter().map(|set| numbered("ss", *set, 1)).collect(),
                "character-variant" => {
                    let value = numbers.get(1).copied().unwrap_or(1);
                    vec![numbered("cv", first, value)]
                }
                "swash" => vec![format!("swsh={first}"), format!("cswh={first}")],
                "ornaments" => vec![format!("ornm={first}")],
                "annotation" => vec![format!("nalt={first}")],
                _ => vec![format!("salt={first}")],
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_features_for_a_family() {
        let (values, wrong) = read_feature_values(
            "\"Font One\", Two",
            "@styleset { nice: 12 4; } @character-variant { alpha: 1 2 } @swash { big: 3 } @no { a: 1 }",
        );
        assert_eq!(wrong.len(), 1);
        let features = |item: &str, family: &str| features_of(item, &[family.to_owned()], &values);
        assert_eq!(features("styleset(nice)", "font one"), ["ss12=1", "ss04=1"]);
        assert_eq!(features("character-variant(alpha)", "two"), ["cv01=2"]);
        assert_eq!(features("swash(big)", "two"), ["swsh=3", "cswh=3"]);
        assert_eq!(features("historical-forms", "two"), ["hist=1"]);
        assert_eq!(features("styleset(nice)", "three"), Vec::<String>::new());
    }

    #[test]
    fn reads_a_palette() {
        let palette = read_font_palette(
            "--mine",
            "font-family: Bixa; base-palette: 1; override-colors: 0 #f00, 2 rgb(0 0 255)",
        );
        let palette = palette.expect("a palette");
        assert_eq!(palette.families, ["bixa"]);
        assert_eq!(palette.base, BasePalette::Index(1));
        assert_eq!(palette.colors.len(), 2);
        assert!(read_font_palette("mine", "font-family: a").is_err());
        assert!(read_font_palette("--mine", "base-palette: 1").is_err());
    }
}
