use std::collections::{HashMap, HashSet};
use std::path::PathBuf;

use sha1::{Digest as _, Sha1};

use super::*;
use crate::classes::Class;

#[derive(Default)]
struct Fake {
    loaded: HashMap<String, Vec<String>>,
    in_jar: HashSet<String>,
    /// Classes that need another defined first, by the class they need.
    needs: HashMap<String, String>,
    defined: Vec<String>,
    redefined: Vec<String>,
}

impl Target for Fake {
    type Class = String;

    fn redefinition_unsupported(&self) -> Option<String> {
        None
    }

    fn own_classes(&mut self, _: &Built) -> Result<Option<HashMap<String, Vec<String>>>, Failure> {
        Ok((!self.loaded.is_empty()).then(|| self.loaded.clone()))
    }

    fn is_modifiable(&mut self, _: &String) -> bool {
        true
    }

    fn is_in_jar(&mut self, name: &str) -> bool {
        self.in_jar.contains(name)
    }

    fn add_libraries(&mut self, _: &[PathBuf]) -> Result<usize, Failure> {
        Ok(0)
    }

    fn define(&mut self, name: &str, _: &[u8]) -> Result<Defined<String>, Failure> {
        if let Some(needed) = self.needs.get(name) {
            if !self.defined.contains(needed) {
                return Ok(Defined::MissingClass(needed.clone()));
            }
        }
        self.defined.push(name.to_owned());
        Ok(Defined::Added)
    }

    fn redefine(&mut self, changed: &[(&String, &[u8])]) -> Result<(), Failure> {
        self.redefined
            .extend(changed.iter().map(|(class, _)| (*class).clone()));
        Ok(())
    }
}

fn built(classes: &[(&str, &[u8])]) -> Built {
    Built {
        classes: classes
            .iter()
            .map(|(name, bytes)| {
                let class = Class {
                    bytes: bytes.to_vec(),
                    digest: Sha1::digest(bytes).into(),
                };
                ((*name).to_owned(), class)
            })
            .collect(),
        libraries: Vec::new(),
    }
}

#[test]
fn a_generated_class_the_jar_lacks_is_defined_even_when_unchanged() {
    assert!(is_pending(true, false));
    assert!(is_pending(false, true));
    assert!(!is_pending(true, true));
}

#[test]
fn a_build_that_did_not_swap_is_not_what_runs() {
    let before = built(&[("A", b"1")]);
    let after = built(&[("A", b"2")]);
    assert_eq!(
        running_after(before.digests(), &after, false),
        before.digests()
    );
    assert_eq!(
        running_after(before.digests(), &after, true),
        after.digests()
    );
}

#[test]
fn changed_loaded_classes_are_redefined_and_new_ones_defined_after_their_supertype() {
    let running = built(&[("Loaded", b"1"), ("Same", b"1"), ("Generated", b"1")]).digests();
    let next = built(&[
        ("Loaded", b"2"),
        ("Same", b"1"),
        ("Generated", b"1"),
        ("Sub", b"1"),
        ("Super", b"1"),
    ]);
    let mut fake = Fake::default();
    fake.loaded.insert("Loaded".into(), vec!["Loaded".into()]);
    fake.in_jar.insert("Same".into());
    fake.needs.insert("Sub".into(), "Super".into());
    let said = swap(&mut fake, &running, &next);
    assert_eq!(said, Ok("redefined=1 added=3".to_owned()));
    assert_eq!(fake.redefined, vec!["Loaded".to_owned()]);
    assert_eq!(fake.defined, vec!["Generated", "Super", "Sub"]);
}

#[test]
fn a_class_whose_supertype_never_comes_fails_the_swap() {
    let next = built(&[("Loaded", b"1"), ("Sub", b"1")]);
    let mut fake = Fake::default();
    fake.loaded.insert("Loaded".into(), vec!["Loaded".into()]);
    fake.needs.insert("Sub".into(), "Gone".into());
    let failed = swap(&mut fake, &next.digests(), &next)
        .err()
        .map(|failure| failure.to_string());
    assert!(failed
        .is_some_and(|text| text.starts_with("redefinitionFailed could not define [\"Sub\"]")));
}

#[test]
fn no_loaded_class_means_the_plugin_is_not_loaded() {
    let next = built(&[("A", b"1")]);
    let failed = swap(&mut Fake::default(), &Running::new(), &next);
    assert_eq!(
        failed.err().map(|failure| failure.to_string()),
        Some("pluginNotLoaded no class of the plugin is loaded".to_owned())
    );
}

#[test]
fn a_library_the_loader_was_made_without_is_added_once() {
    let listed = vec![
        PathBuf::from("/cache/held-1.jar"),
        PathBuf::from("/cache/added-2.jar"),
    ];
    let held = vec!["held-1.jar".to_owned()];
    assert_eq!(
        missing_libraries(&listed, &held),
        vec![PathBuf::from("/cache/added-2.jar").as_path()]
    );
    let held = vec!["held-1.jar".to_owned(), "added-2.jar".to_owned()];
    assert_eq!(missing_libraries(&listed, &held).len(), 0);
}

#[test]
fn the_newest_loader_is_read_from_its_text() {
    assert_eq!(
        instance_of("PluginClassLoader(plugin=x, instanceId=42, state=active)"),
        42
    );
    assert_eq!(instance_of("PluginClassLoader(plugin=x)"), 0);
}
