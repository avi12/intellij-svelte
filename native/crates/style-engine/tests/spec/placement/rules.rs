//! The lines a panel draws in its gaps.

use serde_json::json;

use crate::support::contains;
use crate::support::refused;
use crate::support::translated;

#[test]
fn a_rule_is_a_width_a_style_and_a_color() {
    assert_eq!(
        translated("column-rule", "solid red"),
        json!({"columnRuleWidth": [3], "columnRuleStyle": ["solid"], "columnRuleColor": ["#ff0000"]})
    );
    assert_eq!(
        translated("row-rule", "2px"),
        json!({"rowRuleWidth": [2], "rowRuleStyle": ["none"], "rowRuleColor": ["currentcolor"]})
    );
    assert_eq!(
        translated("rule-width", "thin"),
        json!({"columnRuleWidth": [1], "rowRuleWidth": [1]})
    );
    contains(&refused("rule", "1px 2px 3px 4px"), "is not");
}

#[test]
fn lists_repeat_for_the_gaps_they_reach() {
    assert_eq!(
        translated("column-rule-color", "red, repeat(2, blue, lime)"),
        json!({"columnRuleColor": ["#ff0000", "#0000ff", "#00ff00", "#0000ff", "#00ff00"]})
    );
    assert_eq!(
        translated("row-rule-width", "1px, repeat(auto, 2px, 3px), 4px"),
        json!({"rowRuleWidth": {"before": [1], "repeat": [2, 3], "after": [4]}})
    );
    assert_eq!(
        translated("row-rule", "repeat(auto, 1px dashed)"),
        json!({
            "rowRuleWidth": {"before": [], "repeat": [1], "after": []},
            "rowRuleStyle": {"before": [], "repeat": ["dashed"], "after": []},
            "rowRuleColor": {"before": [], "repeat": ["currentcolor"], "after": []},
        })
    );
    contains(
        &refused("rule-width", "repeat(auto, 1px), repeat(auto, 2px)"),
        "with auto once at most",
    );
    contains(&refused("rule-style", "wavy"), "is not supported");
}

#[test]
fn insets_are_set_for_each_kind_of_end() {
    assert_eq!(
        translated("column-rule-inset", "2px 4px / overlap-join"),
        json!({
            "columnRuleInsetCapStart": 2, "columnRuleInsetCapEnd": 4,
            "columnRuleInsetJunctionStart": "overlap-join", "columnRuleInsetJunctionEnd": "overlap-join",
        })
    );
    assert_eq!(
        translated("row-rule-inset-start", "50%"),
        json!({"rowRuleInsetCapStart": "50%", "rowRuleInsetJunctionStart": "50%"})
    );
    assert_eq!(
        translated("rule-inset-junction", "-3px"),
        json!({
            "columnRuleInsetJunctionStart": -3, "columnRuleInsetJunctionEnd": -3,
            "rowRuleInsetJunctionStart": -3, "rowRuleInsetJunctionEnd": -3,
        })
    );
    contains(&refused("rule-inset", "red"), "overlap-join");
}

#[test]
fn breaks_visibility_and_overlap_are_words() {
    assert_eq!(
        translated("rule-break", "intersection"),
        json!({"columnRuleBreak": "intersection", "rowRuleBreak": "intersection"})
    );
    assert_eq!(
        translated("column-rule-visibility-items", "between"),
        json!({"columnRuleVisibility": "between"})
    );
    assert_eq!(
        translated("rule-overlap", "column-over-row"),
        json!({"ruleOverlap": "column-over-row"})
    );
}
