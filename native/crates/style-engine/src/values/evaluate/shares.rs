//! The percentages of a mix (CSS Values 5, "Normalizing Mix Percentages"), which `color-mix()` and
//! `calc-mix()` read alike.

const PERCENT: f64 = 100.0;

/// The items' percentages, adding up to 100, and what they left of it as a share from 0 to 1. An
/// item without one takes an equal part of what is left. `None` for one outside 0% to 100%.
pub(crate) fn normalized(written: &[Option<f64>]) -> Option<(Vec<f64>, f64)> {
    let is_usable = written
        .iter()
        .flatten()
        .all(|share| (0.0..=PERCENT).contains(share));
    if !is_usable {
        return None;
    }

    let given: f64 = written.iter().flatten().sum();
    let open: f64 = written
        .iter()
        .filter(|share| share.is_none())
        .map(|_| 1.0)
        .sum();
    let has_open = open > 0.0;
    let part = if has_open {
        (PERCENT - given).max(0.0) / open
    } else {
        0.0
    };
    let shares: Vec<f64> = written.iter().map(|share| share.unwrap_or(part)).collect();
    let total: f64 = shares.iter().sum();
    let leftover = (1.0 - total / PERCENT).max(0.0);
    let is_empty = total <= 0.0;
    if is_empty {
        let count: f64 = shares.iter().map(|_| 1.0).sum();
        return Some((vec![PERCENT / count; shares.len()], leftover));
    }

    Some((
        shares.iter().map(|share| share * PERCENT / total).collect(),
        leftover,
    ))
}
