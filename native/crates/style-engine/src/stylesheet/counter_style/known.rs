//! The counter styles CSS itself defines.

use crate::stylesheet::counter_style::longhand::Longhand;
use crate::stylesheet::counter_style::{CounterStyle, System, SPACE};

/// The comma an East Asian list puts after its number.
const COMMA: &str = "\u{3001}";
const KOREAN_COMMA: &str = ", ";
const MOST_LONGHAND: i64 = 9999;
const DIGITS: u32 = 10;

/// The styles that are digits in a row of Unicode, by the zero.
const DIGIT_ZEROS: [(&str, char); 19] = [
    ("decimal", '0'),
    ("arabic-indic", '\u{660}'),
    ("bengali", '\u{9e6}'),
    ("cambodian", '\u{17e0}'),
    ("devanagari", '\u{966}'),
    ("gujarati", '\u{ae6}'),
    ("gurmukhi", '\u{a66}'),
    ("kannada", '\u{ce6}'),
    ("khmer", '\u{17e0}'),
    ("lao", '\u{ed0}'),
    ("malayalam", '\u{d66}'),
    ("mongolian", '\u{1810}'),
    ("myanmar", '\u{1040}'),
    ("oriya", '\u{b66}'),
    ("persian", '\u{6f0}'),
    ("tamil", '\u{be6}'),
    ("telugu", '\u{c66}'),
    ("thai", '\u{e50}'),
    ("tibetan", '\u{f20}'),
];

/// The styles that are one sign whatever the count.
const BULLETS: [(&str, &str); 5] = [
    ("disc", "\u{2022}"),
    ("circle", "\u{25e6}"),
    ("square", "\u{25aa}"),
    ("disclosure-open", "\u{25be}"),
    ("disclosure-closed", "\u{25b8}"),
];

/// The styles that count in letters, and what follows a list's number.
const LETTERS: [(&str, &str, Option<&str>); 9] = [
    ("lower-alpha", "abcdefghijklmnopqrstuvwxyz", None),
    ("lower-latin", "abcdefghijklmnopqrstuvwxyz", None),
    ("upper-alpha", "ABCDEFGHIJKLMNOPQRSTUVWXYZ", None),
    ("upper-latin", "ABCDEFGHIJKLMNOPQRSTUVWXYZ", None),
    ("lower-greek", "αβγδεζηθικλμνξοπρστυφχψω", None),
    (
        "hiragana",
        "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわゐゑをん",
        Some(COMMA),
    ),
    (
        "hiragana-iroha",
        "いろはにほへとちりぬるをわかよたれそつねならむうゐのおくやまけふこえてあさきゆめみしゑひもせす",
        Some(COMMA),
    ),
    (
        "katakana",
        "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヰヱヲン",
        Some(COMMA),
    ),
    (
        "katakana-iroha",
        "イロハニホヘトチリヌルヲワカヨタレソツネナラムウヰノオクヤマケフコエテアサキユメミシヱヒモセス",
        Some(COMMA),
    ),
];

/// The styles that stop after their signs.
const FIXED: [(&str, &str); 2] = [
    ("cjk-earthly-branch", "子丑寅卯辰巳午未申酉戌亥"),
    ("cjk-heavenly-stem", "甲乙丙丁戊己庚辛壬癸"),
];

const UPPER_ROMAN: &[(i64, &str)] = &[
    (1000, "M"),
    (900, "CM"),
    (500, "D"),
    (400, "CD"),
    (100, "C"),
    (90, "XC"),
    (50, "L"),
    (40, "XL"),
    (10, "X"),
    (9, "IX"),
    (5, "V"),
    (4, "IV"),
    (1, "I"),
];
const HEBREW: &[(i64, &str)] = &[
    (10_000, "י׳"),
    (9000, "ט׳"),
    (8000, "ח׳"),
    (7000, "ז׳"),
    (6000, "ו׳"),
    (5000, "ה׳"),
    (4000, "ד׳"),
    (3000, "ג׳"),
    (2000, "ב׳"),
    (1000, "א׳"),
    (400, "ת"),
    (300, "ש"),
    (200, "ר"),
    (100, "ק"),
    (90, "צ"),
    (80, "פ"),
    (70, "ע"),
    (60, "ס"),
    (50, "נ"),
    (40, "מ"),
    (30, "ל"),
    (20, "כ"),
    (19, "יט"),
    (18, "יח"),
    (17, "יז"),
    (16, "טז"),
    (15, "טו"),
    (10, "י"),
    (9, "ט"),
    (8, "ח"),
    (7, "ז"),
    (6, "ו"),
    (5, "ה"),
    (4, "ד"),
    (3, "ג"),
    (2, "ב"),
    (1, "א"),
];
/// One letter for each of one to nine, ten to ninety and so on, lightest first.
const ARMENIAN: &str = "ԱԲԳԴԵԶԷԸԹԺԻԼԽԾԿՀՁՂՃՄՅՆՇՈՉՊՋՌՍՎՏՐՑՒՓՔ";
const GEORGIAN: &str = "აბგდევზჱთიკლმნჲოპჟრსტჳფქღყშჩცძწჭხჴჯჰჵ";
const MOST_ROMAN: i64 = 3999;
const MOST_ARMENIAN: i64 = 9999;
const MOST_GEORGIAN: i64 = 19_999;
const MOST_HEBREW: i64 = 10_999;

/// Styles that say each digit with its unit.
struct Spoken {
    name: &'static str,
    /// Zero to nine.
    digits: &'static str,
    /// Ten, a hundred and a thousand.
    units: &'static str,
    /// Whether a unit stands alone where there is one of it.
    is_one_left_out: bool,
    suffix: &'static str,
    minus: &'static str,
}

const SPOKEN: [Spoken; 5] = [
    Spoken {
        name: "japanese-informal",
        digits: "〇一二三四五六七八九",
        units: "十百千",
        is_one_left_out: true,
        suffix: COMMA,
        minus: "マイナス",
    },
    Spoken {
        name: "japanese-formal",
        digits: "零壱弐参四五六七八九",
        units: "拾百阡",
        is_one_left_out: false,
        suffix: COMMA,
        minus: "マイナス",
    },
    Spoken {
        name: "korean-hangul-formal",
        digits: "영일이삼사오육칠팔구",
        units: "십백천",
        is_one_left_out: false,
        suffix: KOREAN_COMMA,
        minus: "마이너스 ",
    },
    Spoken {
        name: "korean-hanja-informal",
        digits: "零一二三四五六七八九",
        units: "十百千",
        is_one_left_out: true,
        suffix: KOREAN_COMMA,
        minus: "마이너스 ",
    },
    Spoken {
        name: "korean-hanja-formal",
        digits: "零壹貳參四五六七八九",
        units: "拾百仟",
        is_one_left_out: false,
        suffix: KOREAN_COMMA,
        minus: "마이너스 ",
    },
];

/// The Chinese styles: name, digits, units, minus, and whether ten leaves its one out.
const CHINESE: [(&str, &str, &str, &str, bool); 5] = [
    (
        "simp-chinese-informal",
        "零一二三四五六七八九",
        "十百千",
        "负",
        true,
    ),
    (
        "simp-chinese-formal",
        "零壹贰叁肆伍陆柒捌玖",
        "拾佰仟",
        "负",
        false,
    ),
    (
        "trad-chinese-informal",
        "零一二三四五六七八九",
        "十百千",
        "負",
        true,
    ),
    (
        "trad-chinese-formal",
        "零壹貳參肆伍陸柒捌玖",
        "拾佰仟",
        "負",
        false,
    ),
    (
        "cjk-ideographic",
        "零一二三四五六七八九",
        "十百千",
        "負",
        true,
    ),
];

fn letters(text: &str) -> Vec<String> {
    text.chars().map(String::from).collect()
}

fn additive(weights: Vec<(i64, String)>, least: i64, most: i64) -> CounterStyle {
    CounterStyle {
        additive: weights,
        range: Some(vec![(least, most)]),
        ..CounterStyle::new(System::Additive, Vec::new())
    }
}

fn owned(weights: &[(i64, &str)]) -> Vec<(i64, String)> {
    weights
        .iter()
        .map(|(weight, sign)| (*weight, (*sign).to_owned()))
        .collect()
}

// One letter for each digit of each power of ten.
fn by_powers(text: &str) -> Vec<(i64, String)> {
    let mut weights: Vec<(i64, String)> = Vec::new();
    let (mut digit, mut power) = (1, 1);
    for letter in text.chars() {
        weights.push((digit * power, letter.to_string()));
        digit += 1;
        let is_power_done = digit == i64::from(DIGITS);
        if is_power_done {
            digit = 1;
            power *= i64::from(DIGITS);
        }
    }

    weights.reverse();
    weights
}

fn spoken(style: &Spoken) -> CounterStyle {
    let digits = letters(style.digits);
    let mut weights: Vec<(i64, String)> = Vec::new();
    let units = std::iter::once(String::new()).chain(letters(style.units));
    let mut power = 1;
    for unit in units {
        for (digit, sign) in (0_i64..).zip(&digits) {
            let is_zero_of_unit = digit == 0 && power > 1;
            if is_zero_of_unit {
                continue;
            }

            let is_alone = style.is_one_left_out && digit == 1 && power > 1;
            let written = if is_alone {
                unit.clone()
            } else {
                format!("{sign}{unit}")
            };
            weights.push((digit * power, written));
        }

        power *= i64::from(DIGITS);
    }

    weights.sort_by_key(|(weight, _)| std::cmp::Reverse(*weight));
    CounterStyle {
        suffix: Some(style.suffix.to_owned()),
        negative: Some((style.minus.to_owned(), String::new())),
        ..additive(weights, -MOST_LONGHAND, MOST_LONGHAND)
    }
}

fn digits_from(zero: char) -> Vec<String> {
    (0..DIGITS)
        .filter_map(|digit| char::from_u32(u32::from(zero) + digit))
        .map(String::from)
        .collect()
}

fn numbers(name: &str) -> Option<CounterStyle> {
    let zero = DIGIT_ZEROS.iter().find(|(known, _)| *known == name);
    if let Some((_, zero)) = zero {
        return Some(CounterStyle::new(System::Numeric, digits_from(*zero)));
    }

    match name {
        "decimal-leading-zero" => Some(CounterStyle {
            pad: Some((2, "0".to_owned())),
            ..CounterStyle::new(System::Numeric, digits_from('0'))
        }),
        "cjk-decimal" => Some(CounterStyle {
            suffix: Some(COMMA.to_owned()),
            range: Some(vec![(0, i64::MAX)]),
            ..CounterStyle::new(System::Numeric, letters("〇一二三四五六七八九"))
        }),
        _ => None,
    }
}

fn sums(name: &str) -> Option<CounterStyle> {
    Some(match name {
        "upper-roman" => additive(owned(UPPER_ROMAN), 1, MOST_ROMAN),
        "lower-roman" => {
            let mut weights = owned(UPPER_ROMAN);
            for (_, sign) in &mut weights {
                *sign = sign.to_lowercase();
            }

            additive(weights, 1, MOST_ROMAN)
        }
        "hebrew" => additive(owned(HEBREW), 1, MOST_HEBREW),
        "armenian" | "upper-armenian" => additive(by_powers(ARMENIAN), 1, MOST_ARMENIAN),
        "lower-armenian" => additive(by_powers(&ARMENIAN.to_lowercase()), 1, MOST_ARMENIAN),
        "georgian" => additive(by_powers(GEORGIAN), 1, MOST_GEORGIAN),
        _ => {
            let style = SPOKEN.iter().find(|style| style.name == name)?;
            return Some(spoken(style));
        }
    })
}

fn longhand(name: &str) -> Option<CounterStyle> {
    let is_ethiopic = name == "ethiopic-numeric";
    if is_ethiopic {
        return Some(CounterStyle {
            suffix: Some("/ ".to_owned()),
            range: Some(vec![(1, i64::MAX)]),
            ..CounterStyle::new(System::Longhand(Longhand::Ethiopic), Vec::new())
        });
    }

    let (_, digits, units, minus, is_short_ten) =
        CHINESE.iter().find(|(known, ..)| *known == name)?;
    let system = System::Longhand(Longhand::Chinese {
        digits,
        units,
        is_short_ten: *is_short_ten,
    });
    Some(CounterStyle {
        suffix: Some(COMMA.to_owned()),
        negative: Some(((*minus).to_owned(), String::new())),
        range: Some(vec![(-MOST_LONGHAND, MOST_LONGHAND)]),
        ..CounterStyle::new(system, Vec::new())
    })
}

/// The style CSS gives a name (lower case), `None` for a name it does not know.
pub(super) fn style_of(name: &str) -> Option<CounterStyle> {
    if let Some((_, bullet)) = BULLETS.iter().find(|(known, _)| *known == name) {
        return Some(CounterStyle {
            suffix: Some(SPACE.to_owned()),
            ..CounterStyle::new(System::Cyclic, vec![(*bullet).to_owned()])
        });
    }

    if let Some((_, text, suffix)) = LETTERS.iter().find(|(known, ..)| *known == name) {
        return Some(CounterStyle {
            suffix: suffix.map(str::to_owned),
            ..CounterStyle::new(System::Alphabetic, letters(text))
        });
    }

    if let Some((_, text)) = FIXED.iter().find(|(known, _)| *known == name) {
        return Some(CounterStyle {
            suffix: Some(COMMA.to_owned()),
            fallback: Some("cjk-decimal".to_owned()),
            ..CounterStyle::new(System::Fixed(1), letters(text))
        });
    }

    numbers(name)
        .or_else(|| sums(name))
        .or_else(|| longhand(name))
}
