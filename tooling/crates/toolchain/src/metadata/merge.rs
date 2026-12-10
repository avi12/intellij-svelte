//! The shipped typings cover more than one IDE: one model that holds what any of them has. Where
//! two have a name in common, the first model says what it is.

use std::collections::HashSet;
use std::hash::Hash;

use crate::metadata::model::Model;

/// What joins the build numbers of the IDEs a merged model was read from.
pub(crate) const BUILD_SEPARATOR: char = '+';

fn extend_new<T, K: Hash + Eq>(
    into: &mut Vec<T>,
    seen: &mut HashSet<K>,
    items: impl IntoIterator<Item = T>,
    key: impl Fn(&T) -> K,
) {
    into.extend(items.into_iter().filter(|item| seen.insert(key(item))));
}

/// The product code of a build number: `IU` of `IU-263.8311.190`.
fn product_of(build: &str) -> &str {
    build.split_once('-').map_or(build, |(product, _)| product)
}

/// One model of several IDEs, the IDE the package targets first. A point the first IDE does not
/// have is marked with the product that does (`only_in`), which the typings' documentation says.
/// Nothing when no model is given.
pub fn merge_models(models: Vec<Model>) -> Option<Model> {
    let is_single = models.len() == 1;
    let mut models = models.into_iter();
    let mut merged = models.next()?;
    if is_single {
        return Some(merged);
    }
    let mut points = Vec::new();
    let mut seen_points = HashSet::new();
    let mut topics = Vec::new();
    let mut seen_topics = HashSet::new();
    let mut types = Vec::new();
    let mut seen_types = HashSet::new();
    extend_new(
        &mut points,
        &mut seen_points,
        std::mem::take(&mut merged.extension_points),
        |point| point.name.clone(),
    );
    extend_new(
        &mut topics,
        &mut seen_topics,
        std::mem::take(&mut merged.listener_topics),
        |topic| (topic.listener_interface.clone(), topic.area),
    );
    extend_new(
        &mut types,
        &mut seen_types,
        std::mem::take(&mut merged.types),
        |found| found.name.clone(),
    );
    for model in models {
        let product = product_of(&model.build).to_owned();
        let marked = model.extension_points.into_iter().map(|mut point| {
            point.only_in.get_or_insert_with(|| product.clone());
            point
        });
        extend_new(&mut points, &mut seen_points, marked, |point| {
            point.name.clone()
        });
        extend_new(
            &mut topics,
            &mut seen_topics,
            model.listener_topics,
            |topic| (topic.listener_interface.clone(), topic.area),
        );
        extend_new(&mut types, &mut seen_types, model.types, |found| {
            found.name.clone()
        });
        for (name, facts) in model.classes {
            merged.classes.entry(name).or_insert(facts);
        }
        merged.build.push(BUILD_SEPARATOR);
        merged.build.push_str(&model.build);
    }
    merged.extension_points = points;
    merged.listener_topics = topics;
    merged.types = types;
    Some(merged)
}

#[cfg(test)]
mod tests {
    use crate::metadata::merge::merge_models;
    use crate::metadata::model::Model;

    const FIXTURE: &str = include_str!("../../fixtures/manifest-model.json");
    /// A use count the fixture has nowhere, which marks the second model's points.
    const OTHERS_USES: u64 = 100;

    fn fixture() -> Model {
        serde_json::from_str(FIXTURE).unwrap()
    }

    #[test]
    fn a_merged_model_holds_every_point_once_the_first_ide_winning_and_marks_what_only_another_has()
    {
        let mut other = fixture();
        other.build = "IU-9.9.9".to_owned();
        for point in &mut other.extension_points {
            point.uses = OTHERS_USES;
            let is_note = point.name == "com.intellij.note";
            if is_note {
                point.name = "com.intellij.ideaNote".to_owned();
            }
        }
        let first = fixture();
        let count = first.extension_points.len();

        let merged = merge_models(vec![first, other]).unwrap();

        assert_eq!(merged.build, "XX-1.2.3+IU-9.9.9");
        assert_eq!(merged.extension_points.len(), count + 1);
        for point in &merged.extension_points {
            let is_added = point.name == "com.intellij.ideaNote";
            assert_eq!(point.only_in.as_deref(), is_added.then_some("IU"));
            assert_eq!(point.uses == OTHERS_USES, is_added);
        }
    }

    #[test]
    fn one_model_merges_to_itself() {
        let merged = merge_models(vec![fixture()]).unwrap();
        assert_eq!(merged.build, "XX-1.2.3");
        assert!(merged
            .extension_points
            .iter()
            .all(|point| point.only_in.is_none()));
    }
}
