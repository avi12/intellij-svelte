//! `@counter-style`, and how a count is written in one.

mod known;
mod longhand;

use std::collections::HashMap;

use crate::javascript::number::js_trim;
use crate::stylesheet::declarations::parse_declarations;
use crate::values::{split_value, string_or_name, top_level_arguments};
use longhand::Longhand;

const DECIMAL: &str = "decimal";
const SUFFIX: &str = ". ";
const SPACE: &str = " ";
const INFINITE: &str = "infinite";
// A style that names itself through `extends` or `fallback` would never end.
const MOST_STEPS: usize = 8;
// `symbolic` and `additive` repeat signs: a longer text than this falls back, as the CSS allows.
const MOST_SIGNS: u64 = 120;
const NAMELESS: [&str; 4] = ["none", "decimal", "disc", "square"];

/// How the signs of a style make a number.
#[derive(Debug, Clone, PartialEq)]
pub(crate) enum System {
    /// The signs one after another, from the first again.
    Cyclic,
    /// The signs are digits.
    Numeric,
    /// The signs are letters: after the last come two.
    Alphabetic,
    /// The signs repeat: after the last each is doubled.
    Symbolic,
    /// The signs have values that are added.
    Additive,
    /// The signs once, from a number on.
    Fixed(i64),
    /// Another style with some of it changed.
    Extends(String),
    /// Numbers written as they are said.
    Longhand(Longhand),
}

/// A counter style, a descriptor it leaves out `None`.
#[derive(Debug, Clone, PartialEq)]
pub struct CounterStyle {
    pub(crate) system: System,
    pub(crate) symbols: Vec<String>,
    pub(crate) additive: Vec<(i64, String)>,
    pub(crate) prefix: Option<String>,
    pub(crate) suffix: Option<String>,
    pub(crate) negative: Option<(String, String)>,
    pub(crate) range: Option<Vec<(i64, i64)>>,
    pub(crate) pad: Option<(usize, String)>,
    pub(crate) fallback: Option<String>,
}

impl CounterStyle {
    fn new(system: System, symbols: Vec<String>) -> Self {
        Self {
            system,
            symbols,
            additive: Vec::new(),
            prefix: None,
            suffix: None,
            negative: None,
            range: None,
            pad: None,
            fallback: None,
        }
    }

    // The style it extends, with what this one says over it.
    fn over(self, base: Self) -> Self {
        Self {
            system: base.system,
            symbols: base.symbols,
            additive: base.additive,
            prefix: self.prefix.or(base.prefix),
            suffix: self.suffix.or(base.suffix),
            negative: self.negative.or(base.negative),
            range: self.range.or(base.range),
            pad: self.pad.or(base.pad),
            fallback: self.fallback.or(base.fallback),
        }
    }

    fn is_in_range(&self, count: i64) -> bool {
        if let Some(range) = &self.range {
            return range
                .iter()
                .any(|(least, most)| (*least..=*most).contains(&count));
        }

        match self.system {
            System::Alphabetic | System::Symbolic => count > 0,
            System::Additive => count >= 0,
            _ => true,
        }
    }

    // The signs of a count, without its sign and padding; `None` when the system has none for it.
    fn signs(&self, count: u64) -> Option<String> {
        let length = u64::try_from(self.symbols.len()).ok()?;
        let sign = |index: u64| self.symbols.get(usize::try_from(index).ok()?);
        match &self.system {
            System::Cyclic | System::Extends(_) | System::Fixed(_) => None,
            System::Numeric => {
                let mut digits = Vec::new();
                let mut rest = count;
                loop {
                    digits.push(sign(rest.checked_rem(length)?)?.as_str());
                    rest /= length;
                    let is_nothing = rest == 0;
                    if is_nothing {
                        break;
                    }
                }

                digits.reverse();
                (length > 1).then(|| digits.concat())
            }
            System::Alphabetic => {
                let mut letters = Vec::new();
                let mut rest = count;
                let mut has_more = rest > 0;
                while has_more {
                    rest -= 1;
                    letters.push(sign(rest.checked_rem(length)?)?.as_str());
                    rest /= length;
                    has_more = rest > 0;
                }

                letters.reverse();
                Some(letters.concat())
            }
            System::Symbolic => {
                let place = count.checked_sub(1)?;
                let times = place.checked_div(length)? + 1;
                let times = usize::try_from(times)
                    .ok()
                    .filter(|_| times <= MOST_SIGNS)?;
                Some(sign(place % length)?.repeat(times))
            }
            System::Additive => self.sum(count),
            System::Longhand(longhand) => Some(longhand.write(count)),
        }
    }

    fn sum(&self, count: u64) -> Option<String> {
        let mut rest = i64::try_from(count).ok()?;
        let is_nothing = rest == 0;
        if is_nothing {
            return self
                .additive
                .iter()
                .find(|(weight, _)| *weight == 0)
                .map(|(_, sign)| sign.clone());
        }

        let mut out = String::new();
        for (weight, sign) in self.additive.iter().filter(|(weight, _)| *weight > 0) {
            let times = rest / weight;
            let is_long = times.unsigned_abs() > MOST_SIGNS;
            if is_long {
                return None;
            }

            out.push_str(&sign.repeat(usize::try_from(times).ok()?));
            rest %= weight;
        }

        (rest == 0).then_some(out)
    }

    // The count as this style writes it, `None` when its fallback must.
    fn write(&self, count: i64) -> Option<String> {
        if !self.is_in_range(count) {
            return None;
        }

        let length = i64::try_from(self.symbols.len()).ok()?;
        let sign = |index: i64| self.symbols.get(usize::try_from(index).ok()?).cloned();
        match &self.system {
            System::Cyclic => return sign((count - 1).checked_rem_euclid(length)?),
            System::Fixed(first) => return sign(count - first),
            _ => {}
        }

        let signs = self.signs(count.unsigned_abs())?;
        let minus = ("-".to_owned(), String::new());
        let (before, after) = self.negative.as_ref().unwrap_or(&minus);
        let is_negative = count < 0;
        let mut width = signs.chars().count();
        if is_negative {
            width += before.chars().count() + after.chars().count();
        }

        let padding = self.pad.as_ref().map_or_else(String::new, |(least, sign)| {
            sign.repeat(least.saturating_sub(width))
        });
        Some(if is_negative {
            format!("{before}{padding}{signs}{after}")
        } else {
            format!("{padding}{signs}")
        })
    }
}

/// The counter styles of the sheets, over those CSS defines.
#[derive(Debug, Clone, Copy)]
pub(crate) struct CounterStyles<'a>(pub(crate) &'a HashMap<String, CounterStyle>);

/// A count in its style, with what stands around it as a list's marker.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Written {
    pub(crate) prefix: String,
    pub(crate) text: String,
    pub(crate) suffix: String,
}

impl CounterStyles<'_> {
    fn named(self, name: &str) -> Option<CounterStyle> {
        let mut style = self
            .0
            .get(name)
            .cloned()
            .or_else(|| known::style_of(&name.to_lowercase()))?;
        for _ in 0..MOST_STEPS {
            let System::Extends(base) = &style.system else {
                return Some(style);
            };
            let base = self
                .0
                .get(base)
                .filter(|_| base != name)
                .cloned()
                .or_else(|| known::style_of(&base.to_lowercase()))
                .or_else(|| known::style_of(DECIMAL))?;
            style = style.over(base);
        }

        known::style_of(DECIMAL)
    }

    fn read(self, written: &str) -> Option<CounterStyle> {
        let inside = written
            .get(..SYMBOLS.len())
            .filter(|start| start.eq_ignore_ascii_case(SYMBOLS))
            .and_then(|_| written.get(SYMBOLS.len()..)?.strip_suffix(')'));
        match inside {
            Some(inside) => symbols_function(inside),
            None => self.named(written),
        }
    }

    /// A count in the style of a name or a `symbols()`; an unknown one is `decimal`.
    pub(crate) fn write(self, written: &str, count: i64) -> Written {
        let style = self.read(written).or_else(|| known::style_of(DECIMAL));
        let mut text = None;
        let mut current = style.clone();
        for _ in 0..MOST_STEPS {
            let Some(trying) = current else {
                break;
            };

            text = trying.write(count);
            if text.is_some() {
                break;
            }

            current = self.named(trying.fallback.as_deref().unwrap_or(DECIMAL));
        }

        let (prefix, suffix) = style.map_or((None, None), |style| (style.prefix, style.suffix));
        Written {
            prefix: prefix.unwrap_or_default(),
            text: text.unwrap_or_else(|| count.to_string()),
            suffix: suffix.unwrap_or_else(|| SUFFIX.to_owned()),
        }
    }
}

const SYMBOLS: &str = "symbols(";

fn system_of(value: &str) -> Option<System> {
    let parts = split_value(value);
    let words: Vec<&str> = parts.iter().map(String::as_str).collect();
    Some(match words.as_slice() {
        ["cyclic"] => System::Cyclic,
        ["numeric"] => System::Numeric,
        ["alphabetic"] => System::Alphabetic,
        ["symbolic"] => System::Symbolic,
        ["additive"] => System::Additive,
        ["fixed"] => System::Fixed(1),
        ["fixed", first] => System::Fixed(first.parse().ok()?),
        ["extends", base] => System::Extends((*base).to_owned()),
        _ => return None,
    })
}

fn signs_of(value: &str) -> Option<Vec<String>> {
    let signs: Vec<String> = split_value(value)
        .iter()
        .map(|word| string_or_name(word))
        .collect::<Option<_>>()?;
    (!signs.is_empty()).then_some(signs)
}

fn symbols_function(inside: &str) -> Option<CounterStyle> {
    let parts = split_value(inside);
    let first = parts.first()?;
    let (system, signs) = match system_of(first) {
        Some(system) => (system, parts.get(1..)?),
        None => (System::Symbolic, parts.as_slice()),
    };
    let signs: Vec<String> = signs
        .iter()
        .map(|word| string_or_name(word))
        .collect::<Option<_>>()?;
    let mut style = CounterStyle::new(system, signs);
    style.suffix = Some(SPACE.to_owned());
    (!style.symbols.is_empty()).then_some(style)
}

fn weights_of(value: &str) -> Option<Vec<(i64, String)>> {
    let weights: Vec<(i64, String)> = top_level_arguments(value)
        .into_iter()
        .map(|item| {
            let parts = split_value(item);
            let [first, second] = parts.as_slice() else {
                return None;
            };
            let (weight, sign) = match first.parse::<i64>() {
                Ok(weight) => (weight, second),
                Err(_) => (second.parse().ok()?, first),
            };
            Some((weight, string_or_name(sign)?))
        })
        .collect::<Option<_>>()?;
    let is_descending = weights
        .iter()
        .zip(weights.iter().skip(1))
        .all(|((heavier, _), (lighter, _))| heavier > lighter);
    is_descending.then_some(weights)
}

fn range_of(value: &str) -> Option<Vec<(i64, i64)>> {
    top_level_arguments(value)
        .into_iter()
        .map(|item| {
            let parts = split_value(item);
            let [least, most] = parts.as_slice() else {
                return None;
            };
            let bound = |word: &str, infinite: i64| {
                let is_open = word == INFINITE;
                if is_open {
                    Some(infinite)
                } else {
                    word.parse().ok()
                }
            };
            let (least, most) = (bound(least, i64::MIN)?, bound(most, i64::MAX)?);
            (least <= most).then_some((least, most))
        })
        .collect()
}

fn pad_of(value: &str) -> Option<(usize, String)> {
    let parts = split_value(value);
    let [first, second] = parts.as_slice() else {
        return None;
    };
    match first.parse() {
        Ok(least) => Some((least, string_or_name(second)?)),
        Err(_) => Some((second.parse().ok()?, string_or_name(first)?)),
    }
}

/// Reads an `@counter-style`, or why it is skipped.
pub(crate) fn read_counter_style(name: &str, body: &str) -> Result<(String, CounterStyle), String> {
    let name = js_trim(name);
    let is_usable =
        !name.is_empty() && !name.contains(char::is_whitespace) && !NAMELESS.contains(&name);
    if !is_usable {
        return Err("it needs a name of its own".to_owned());
    }

    let mut style = CounterStyle::new(System::Symbolic, Vec::new());
    let mut wrong = None;
    for declaration in parse_declarations(body) {
        let value = js_trim(&declaration.value);
        let read = match declaration.property.as_str() {
            "system" => system_of(value).map(|system| style.system = system),
            "symbols" => signs_of(value).map(|signs| style.symbols = signs),
            "additive-symbols" => weights_of(value).map(|weights| style.additive = weights),
            "prefix" => string_or_name(value).map(|sign| style.prefix = Some(sign)),
            "suffix" => string_or_name(value).map(|sign| style.suffix = Some(sign)),
            "negative" => signs_of(value).map(|signs| {
                let mut signs = signs.into_iter();
                let before = signs.next().unwrap_or_default();
                style.negative = Some((before, signs.next().unwrap_or_default()));
            }),
            "range" if value == "auto" => {
                style.range = None;
                Some(())
            }
            "range" => range_of(value).map(|range| style.range = Some(range)),
            "pad" => pad_of(value).map(|pad| style.pad = Some(pad)),
            "fallback" => {
                style.fallback = Some(value.to_owned());
                Some(())
            }
            // A screen reader says the text the count is written as, which is what `auto` asks.
            "speak-as" => Some(()),
            _ => None,
        };
        if read.is_none() {
            wrong = Some(format!(
                "\"{}: {value}\" is not a descriptor it can read",
                declaration.property
            ));
        }
    }

    if let Some(wrong) = wrong {
        return Err(wrong);
    }

    let has_signs = match style.system {
        System::Extends(_) => style.symbols.is_empty() && style.additive.is_empty(),
        System::Additive => !style.additive.is_empty(),
        System::Numeric | System::Alphabetic => style.symbols.len() > 1,
        _ => !style.symbols.is_empty(),
    };
    if !has_signs {
        return Err(
            "it needs symbols (additive-symbols for additive, two or more for numeric and alphabetic, none for extends)"
                .to_owned(),
        );
    }

    Ok((name.to_owned(), style))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn written(styles: &HashMap<String, CounterStyle>, style: &str, count: i64) -> String {
        CounterStyles(styles).write(style, count).text
    }

    #[test]
    fn writes_counts_in_the_styles_css_defines() {
        let none = HashMap::new();
        for (style, count, expected) in [
            ("decimal", "-12", "-12"),
            ("decimal-leading-zero", "7", "07"),
            ("decimal-leading-zero", "-7", "-7"),
            ("lower-alpha", "28", "ab"),
            ("upper-latin", "703", "AAA"),
            ("lower-roman", "1994", "mcmxciv"),
            ("upper-roman", "4000", "4000"),
            ("lower-greek", "3", "\u{3b3}"),
            ("hebrew", "15", "\u{5d8}\u{5d5}"),
            ("hebrew", "1234", "\u{5d0}\u{5f3}\u{5e8}\u{5dc}\u{5d3}"),
            ("arabic-indic", "120", "\u{661}\u{662}\u{660}"),
            ("armenian", "1996", "\u{54c}\u{54b}\u{542}\u{536}"),
            ("georgian", "12", "\u{10d8}\u{10d1}"),
            ("cjk-heavenly-stem", "11", "\u{4e00}\u{4e00}"),
            ("simp-chinese-informal", "10", "\u{5341}"),
            (
                "simp-chinese-informal",
                "1005",
                "\u{4e00}\u{5343}\u{96f6}\u{4e94}",
            ),
            ("japanese-informal", "21", "\u{4e8c}\u{5341}\u{4e00}"),
            ("japanese-formal", "10", "\u{58f1}\u{62fe}"),
            ("korean-hangul-formal", "0", "\u{c601}"),
            ("ethiopic-numeric", "100", "\u{137b}"),
            (
                "ethiopic-numeric",
                "78010092",
                "\u{1378}\u{1370}\u{137b}\u{1369}\u{137c}\u{137a}\u{136a}",
            ),
            ("disc", "5", "\u{2022}"),
            ("symbols(cyclic \"*\" \"+\")", "4", "+"),
            ("symbols(\"*\" \"+\")", "4", "++"),
            ("no-such-style", "4", "4"),
        ] {
            let number = count.parse().unwrap();
            assert_eq!(written(&none, style, number), expected, "{style} {count}");
        }
    }

    #[test]
    fn reads_the_styles_a_sheet_defines() {
        let mut styles = HashMap::new();
        for (name, body) in [
            (
                "dice",
                "system: additive; additive-symbols: 6 F, 1 A; suffix: \" \"; range: 1 60",
            ),
            (
                "wide",
                "system: extends decimal; prefix: \"(\"; suffix: \")\"; pad: 3 \"0\"; negative: \"[\" \"]\"",
            ),
            ("three", "system: fixed; symbols: a b c; fallback: wide"),
        ] {
            let (name, style) = read_counter_style(name, body).unwrap();
            styles.insert(name, style);
        }

        assert_eq!(written(&styles, "dice", 13), "FFA");
        assert_eq!(written(&styles, "wide", -4), "[4]");
        assert_eq!(written(&styles, "three", 2), "b");
        assert_eq!(written(&styles, "three", 9), "009");
        assert_eq!(CounterStyles(&styles).write("wide", 1).suffix, ")");
        assert!(read_counter_style("none", "symbols: a").is_err());
        assert!(read_counter_style("x", "system: numeric; symbols: a").is_err());
        assert!(read_counter_style("x", "symbol: a").is_err());
    }
}
