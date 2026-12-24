//! The tracks of a grid, the lines children sit on and the shorthands, as the host reads them.

use serde_json::json;
use serde_json::Value;
use style_engine::stylesheet::stylesheet_problems;

use crate::support::contains;
use crate::support::refused;
use crate::support::translated;

#[track_caller]
fn columns(value: &str, expected: &Value) {
    assert_eq!(
        translated("grid-template-columns", value),
        json!({ "gridColumns": expected }),
        "{value}"
    );
}

#[test]
fn every_kind_of_track_is_written_in_one_form() {
    columns("auto 1fr 120px", &json!(["auto", "1fr", "120px"]));
    columns("0 25% Min-Content", &json!(["0px", "25%", "min-content"]));
    columns(
        "minmax( 100px , 1fr ) fit-content(50%)",
        &json!(["minmax(100px, 1fr)", "fit-content(50%)"]),
    );
    columns(
        "calc(50% - 10px) minmax(auto, max-content)",
        &json!(["calc(50% + -10px)", "minmax(auto, max-content)"]),
    );
    columns("none", &Value::Null);
}

#[test]
fn repeats_and_line_names_are_written_out() {
    columns(
        "[start] repeat(2, [a b] 1fr 40px) [end]",
        &json!(["[start]", "[a b]", "1fr", "40px", "[a b]", "1fr", "40px", "[end]"]),
    );
    columns(
        "repeat(auto-fill, minmax(min(100%, 200px), 1fr))",
        &json!(["repeat(auto-fill, minmax(min(100%, 200px), 1fr))"]),
    );
    columns(
        "40px repeat(auto-fit, [a] 100px)",
        &json!(["40px", "repeat(auto-fit, [a] 100px)"]),
    );
    columns(
        "subgrid [a] repeat(2, [b])",
        &json!(["subgrid", "[a]", "[b]", "[b]"]),
    );
}

#[test]
fn a_track_list_no_browser_takes_is_refused() {
    let refusal = |value: &str| refused("grid-template-columns", value);
    contains(&refusal("1fr -10px"), "\"-10px\" is not supported");
    contains(&refusal("minmax(1fr, 2fr)"), "is not supported");
    contains(&refusal("repeat(0, 1fr)"), "is not supported");
    contains(&refusal("repeat(auto-fill, 1fr)"), "cannot be counted");
    contains(
        &refusal("1fr repeat(auto-fill, 100px)"),
        "cannot be counted",
    );
    contains(&refusal("[a] [b]"), "gives no track");
    contains(&refusal("[span]"), "is not supported");
}

#[test]
fn tracks_the_grid_adds_have_sizes_and_a_direction() {
    assert_eq!(
        translated("grid-auto-rows", "40px minmax(20px, auto)"),
        json!({"gridAutoRows": ["40px", "minmax(20px, auto)"]})
    );
    contains(
        &refused("grid-auto-columns", "repeat(2, 1fr)"),
        "is not supported",
    );
    assert_eq!(
        translated("grid-auto-flow", "dense"),
        json!({"gridAutoFlow": "row dense"})
    );
    assert_eq!(
        translated("grid-auto-flow", "Column"),
        json!({"gridAutoFlow": "column"})
    );
    contains(&refused("grid-auto-flow", "row column"), "is not supported");
}

#[test]
fn children_sit_on_lines_by_number_name_and_span() {
    assert_eq!(
        translated("grid-column", "1 / -1"),
        json!({"gridColumnStart": "1", "gridColumnEnd": "-1"})
    );
    assert_eq!(
        translated("grid-row", "span 2"),
        json!({"gridRowStart": "span 2", "gridRowEnd": null})
    );
    assert_eq!(
        translated("grid-row", "main"),
        json!({"gridRowStart": "main", "gridRowEnd": "main"})
    );
    assert_eq!(
        translated("grid-column", "main 2 / main Span"),
        json!({"gridColumnStart": "2 main", "gridColumnEnd": "span main"})
    );
    assert_eq!(
        translated("grid-row-start", "auto"),
        json!({"gridRowStart": null})
    );
    for wrong in ["0", "span -1", "1 2", "a b", "1.5", "span", "1 / 2 / 3"] {
        contains(&refused("grid-row", wrong), "is not a line of a grid");
    }
}

#[test]
fn grid_area_takes_a_name_or_up_to_four_lines() {
    let lines = |row: &str, column: &str, row_end: &str, column_end: &str| {
        let line = |text: &str| (text != "auto").then(|| text.to_owned());
        json!({
            "gridRowStart": line(row), "gridColumnStart": line(column),
            "gridRowEnd": line(row_end), "gridColumnEnd": line(column_end),
        })
    };
    let area = |value: &str| translated("grid-area", value);
    assert_eq!(area("main"), lines("main", "main", "main", "main"));
    assert_eq!(area("auto"), lines("auto", "auto", "auto", "auto"));
    assert_eq!(area("1 / 2"), lines("1", "2", "auto", "auto"));
    assert_eq!(area("a / 2 / 3"), lines("a", "2", "3", "auto"));
    assert_eq!(area("a / b"), lines("a", "b", "a", "b"));
    assert_eq!(area("1 / 2 / 3 / 4"), lines("1", "2", "3", "4"));
}

#[test]
fn named_areas_are_rows_of_names_and_rectangles() {
    assert_eq!(
        translated("grid-template-areas", "\"head  head\" 'side main'"),
        json!({"gridAreas": ["head head", "side main"]})
    );
    contains(
        &refused("grid-template-areas", "\"a b\" \"c\""),
        "the same number of columns",
    );
    contains(
        &refused("grid-template-areas", "\"a b\" \"b a\""),
        "do not make one rectangle",
    );
}

#[test]
fn shorthands_set_every_part_of_a_grid() {
    assert_eq!(
        translated("grid-template", "auto 1fr / 200px 1fr"),
        json!({"gridRows": ["auto", "1fr"], "gridColumns": ["200px", "1fr"], "gridAreas": null})
    );
    assert_eq!(
        translated(
            "grid-template",
            "[top] \"head head\" 40px \"side main\" [end] / auto 1fr"
        ),
        json!({
            "gridRows": ["[top]", "40px", "auto", "[end]"],
            "gridColumns": ["auto", "1fr"],
            "gridAreas": ["head head", "side main"],
        })
    );
    let whole = |value: &str, set: &Value| {
        let mut expected = json!({
            "gridRows": null, "gridColumns": null, "gridAreas": null,
            "gridAutoRows": null, "gridAutoColumns": null, "gridAutoFlow": null,
        });
        for (key, value) in set.as_object().unwrap() {
            expected[key] = value.clone();
        }

        assert_eq!(translated("grid", value), expected, "{value}");
    };
    whole("none", &json!({}));
    whole(
        "auto / 1fr 1fr",
        &json!({"gridRows": ["auto"], "gridColumns": ["1fr", "1fr"]}),
    );
    whole(
        "auto-flow dense 40px / repeat(2, 1fr)",
        &json!({"gridColumns": ["1fr", "1fr"], "gridAutoRows": ["40px"], "gridAutoFlow": "row dense"}),
    );
    whole(
        "100px / auto-flow",
        &json!({"gridRows": ["100px"], "gridAutoFlow": "column"}),
    );
    contains(&refused("grid-template", "1fr"), "is not supported");
}

#[test]
fn a_track_in_a_relative_unit_is_read_at_the_default_size_by_the_build() {
    let css = "panel { display: grid; grid-template-columns: repeat(auto-fit, minmax(10em, 1fr)) }";
    let problems = stylesheet_problems(css, "a.css", None);
    assert_eq!(problems.errors, Vec::<String>::new());
}

#[test]
fn lanes_count_as_even_within_a_tolerance() {
    let tolerance = |value: &str| translated("fit-tolerance", value)["fitTolerance"].clone();
    assert_eq!(tolerance("normal"), Value::Null);
    assert_eq!(tolerance("infinite"), json!("infinite"));
    assert_eq!(tolerance("20px"), json!(20));
    contains(&refused("fit-tolerance", "-1px"), "is not supported");
}
