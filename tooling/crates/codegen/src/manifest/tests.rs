use toolchain::metadata::Model;

use crate::manifest::{bean_points, enums, tables};

fn model() -> Model {
    let text = include_str!("../../../toolchain/fixtures/manifest-model.json");
    serde_json::from_str(text).unwrap()
}

#[test]
fn only_beans_that_take_no_class_and_are_not_internal_are_typed() {
    let model = model();
    let names: Vec<&str> = bean_points(&model)
        .iter()
        .map(|point| point.name.as_str())
        .collect();
    assert_eq!(names, ["com.intellij.note", "org.extra.flag"]);
}

#[test]
fn a_point_becomes_a_schema_with_its_attributes_required_ones_first_and_its_documentation() {
    let model = model();
    let points = bean_points(&model);
    let enums = enums::bean_enums(&points).unwrap();
    assert_eq!(
        tables::render(&model.build, &points, &enums),
        include_str!("../../fixtures/extension-points.ts.txt")
    );
}

#[test]
fn an_enum_is_named_after_its_class_a_nested_one_with_the_beans_name_members_upper_case() {
    let model = model();
    let enums = enums::bean_enums(&bean_points(&model)).unwrap();
    assert_eq!(
        enums::render(&model.build, &enums),
        include_str!("../../fixtures/enums.ts.txt")
    );
}
