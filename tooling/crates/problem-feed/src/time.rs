//! The time of a line, in UTC, as text that sorts by time.

use std::time::{SystemTime, UNIX_EPOCH};

const SECONDS_PER_DAY: u64 = 86_400;
const SECONDS_PER_HOUR: u64 = 3_600;
const SECONDS_PER_MINUTE: u64 = 60;
/// Days from 0000-03-01 to 1970-01-01 in the proleptic Gregorian calendar.
const EPOCH_SHIFT: u64 = 719_468;
const DAYS_PER_ERA: u64 = 146_097;
const YEARS_PER_ERA: u64 = 400;
const DAYS_PER_YEAR: u64 = 365;
/// Days in four years, a century and an era less one: the leap days within an era.
const DAYS_PER_FOUR_YEARS: u64 = 1_460;
const DAYS_PER_CENTURY: u64 = 36_524;
const LEAP_EVERY: u64 = 4;
const CENTURY: u64 = 100;
/// The months from March are counted in a cycle of five that spans 153 days.
const MONTH_CYCLE: u64 = 5;
const DAYS_PER_MONTH_CYCLE: u64 = 153;
/// March, the first month of the shifted year, and the months after it in the same year.
const MARCH: u64 = 3;
const MONTHS_FROM_MARCH: u64 = 10;
const MONTHS_PER_YEAR: u64 = 12;

/// Now, as `YYYY-MM-DDTHH:MM:SS.mmmZ`.
pub(crate) fn now() -> String {
    format_time(SystemTime::now())
}

fn format_time(instant: SystemTime) -> String {
    let since = instant.duration_since(UNIX_EPOCH).unwrap_or_default();
    let seconds = since.as_secs();
    let (year, month, day) = civil(seconds / SECONDS_PER_DAY);
    let of_day = seconds % SECONDS_PER_DAY;
    format!(
        "{year:04}-{month:02}-{day:02}T{:02}:{:02}:{:02}.{:03}Z",
        of_day / SECONDS_PER_HOUR,
        of_day % SECONDS_PER_HOUR / SECONDS_PER_MINUTE,
        of_day % SECONDS_PER_MINUTE,
        since.subsec_millis()
    )
}

/// The year, month and day of a count of days since 1970-01-01 (Howard Hinnant's `civil_from_days`).
fn civil(days: u64) -> (u64, u64, u64) {
    let shifted = days + EPOCH_SHIFT;
    let era = shifted / DAYS_PER_ERA;
    let of_era = shifted - era * DAYS_PER_ERA;
    let leap_days =
        of_era / DAYS_PER_FOUR_YEARS - of_era / DAYS_PER_CENTURY + of_era / (DAYS_PER_ERA - 1);
    let year_of_era = (of_era - leap_days) / DAYS_PER_YEAR;
    let of_year =
        of_era - (DAYS_PER_YEAR * year_of_era + year_of_era / LEAP_EVERY - year_of_era / CENTURY);
    let shifted_month = (MONTH_CYCLE * of_year + 2) / DAYS_PER_MONTH_CYCLE;
    let day = of_year - (DAYS_PER_MONTH_CYCLE * shifted_month + 2) / MONTH_CYCLE + 1;
    let is_this_year = shifted_month < MONTHS_FROM_MARCH;
    let month = if is_this_year {
        shifted_month + MARCH
    } else {
        shifted_month + MARCH - MONTHS_PER_YEAR
    };
    let is_early = month <= 2;
    let year = year_of_era + era * YEARS_PER_ERA + u64::from(is_early);
    (year, month, day)
}

#[cfg(test)]
mod tests {
    use std::time::Duration;

    use super::*;

    fn time_at(seconds: u64, millis: u64) -> String {
        format_time(UNIX_EPOCH + Duration::from_secs(seconds) + Duration::from_millis(millis))
    }

    #[test]
    fn times_are_utc_with_milliseconds() {
        assert_eq!(time_at(0, 0), "1970-01-01T00:00:00.000Z");
        assert_eq!(time_at(1_700_000_000, 45), "2023-11-14T22:13:20.045Z");
        assert_eq!(time_at(951_782_400, 0), "2000-02-29T00:00:00.000Z");
        assert_eq!(time_at(1_798_761_599, 999), "2026-12-31T23:59:59.999Z");
    }
}
