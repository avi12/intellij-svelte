//! Counts written the way a language says them, which no list of signs can do.

const TEN: u64 = 10;
const HUNDRED: u64 = 100;
const HUNDRED_SIGN: char = '\u{137b}';
const TEN_THOUSAND_SIGN: char = '\u{137c}';
const ETHIOPIC_ONES: &str =
    "\u{1369}\u{136a}\u{136b}\u{136c}\u{136d}\u{136e}\u{136f}\u{1370}\u{1371}";
const ETHIOPIC_TENS: &str =
    "\u{1372}\u{1373}\u{1374}\u{1375}\u{1376}\u{1377}\u{1378}\u{1379}\u{137a}";

/// A way of writing out a number.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Longhand {
    /// Digits with the unit after each, and one zero for the units left out between them.
    Chinese {
        /// Zero to nine.
        digits: &'static str,
        /// Ten, a hundred and a thousand.
        units: &'static str,
        /// Whether ten to nineteen leave their one out.
        is_short_ten: bool,
    },
    /// Pairs of digits, with a hundred or ten thousand between them.
    Ethiopic,
}

fn digit_of(digits: &str, digit: u64) -> Option<char> {
    digits.chars().nth(usize::try_from(digit).ok()?)
}

fn chinese(count: u64, digits: &str, units: &str, is_short_ten: bool) -> String {
    let is_nothing = count == 0;
    if is_nothing {
        return digits.chars().take(1).collect();
    }

    let is_teen = is_short_ten && (TEN..2 * TEN).contains(&count);
    let written: Vec<u64> = count
        .to_string()
        .bytes()
        .map(|byte| u64::from(byte.saturating_sub(b'0')))
        .collect();
    let mut out = String::new();
    let mut is_after_zero = false;
    for (i_digit, digit) in written.iter().enumerate() {
        let is_zero = *digit == 0;
        if is_zero {
            is_after_zero = true;
            continue;
        }

        if is_after_zero {
            out.extend(digits.chars().next());
            is_after_zero = false;
        }

        let is_left_out = is_teen && i_digit == 0;
        if !is_left_out {
            out.extend(digit_of(digits, *digit));
        }

        let place = written.len() - i_digit - 1;
        out.extend(
            place
                .checked_sub(1)
                .and_then(|unit| units.chars().nth(unit)),
        );
    }

    out
}

fn ethiopic(count: u64) -> String {
    let is_one = count == 1;
    if is_one {
        return ETHIOPIC_ONES.chars().take(1).collect();
    }

    let mut groups = Vec::new();
    let mut rest = count;
    let mut has_more = true;
    while has_more {
        groups.push(rest % HUNDRED);
        rest /= HUNDRED;
        has_more = rest > 0;
    }

    let mut out = String::new();
    for (i_group, group) in groups.iter().enumerate().rev() {
        let is_odd = i_group % 2 == 1;
        let is_first = i_group + 1 == groups.len();
        let is_bare = *group == 0 || (*group == 1 && (is_first || is_odd));
        if !is_bare {
            let tens = (group / TEN).checked_sub(1);
            let ones = (group % TEN).checked_sub(1);
            out.extend(tens.and_then(|tens| digit_of(ETHIOPIC_TENS, tens)));
            out.extend(ones.and_then(|ones| digit_of(ETHIOPIC_ONES, ones)));
        }

        let sign = if is_odd {
            (*group != 0).then_some(HUNDRED_SIGN)
        } else {
            (i_group != 0).then_some(TEN_THOUSAND_SIGN)
        };
        out.extend(sign);
    }

    out
}

impl Longhand {
    /// The number written out.
    pub(crate) fn write(self, count: u64) -> String {
        match self {
            Self::Chinese {
                digits,
                units,
                is_short_ten,
            } => chinese(count, digits, units, is_short_ten),
            Self::Ethiopic => ethiopic(count),
        }
    }
}
