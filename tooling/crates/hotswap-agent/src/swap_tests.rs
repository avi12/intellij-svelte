use std::collections::{HashMap, HashSet};
use std::path::PathBuf;

use sha1::{Digest as _, Sha1};

use super::*;
use crate::classes::Class;
use crate::references::tests::class_file;

#[derive(Default)]
struct Fake {
    loaded: HashMap<String, Vec<String>>,
    in_jar: HashSet<String>,
    /// Classes that need another defined first, by the class they need.
    needs: HashMap<String, String>,
    defined: Vec<String>,
    redefined: Vec<String>,
    /// Classes the JVM refuses to define or redefine.
    refused: HashSet<String>,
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
        if self.refused.contains(name) {
            return Err(Failure::of_jvm("java.lang.VerifyError"));
        }
        if let Some(needed) = self.needs.get(name) {
            if !self.defined.contains(needed) {
                return Ok(Defined::MissingClass(needed.clone()));
            }
        }
        self.defined.push(name.to_owned());
        Ok(Defined::Added)
    }

    fn redefine(&mut self, changed: &[(&String, &[u8])]) -> Result<(), Failure> {
        if changed
            .iter()
            .any(|(class, _)| self.refused.contains(*class))
        {
            return Err(Failure::of_jvm("JVMTI_ERROR_FAILS_VERIFICATION"));
        }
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
fn a_build_that_did_not_swap_is_not_what_runs_nor_is_a_held_class() {
    let before = built(&[("A", b"1"), ("B", b"1")]);
    let after = built(&[("A", b"2"), ("B", b"2"), ("C", b"1")]);
    assert_eq!(
        running_after(before.digests(), &after, None),
        before.digests()
    );
    assert_eq!(
        running_after(before.digests(), &after, Some(&Held::new())),
        after.digests()
    );
    let held = Held::from([
        ("B".to_owned(), String::new()),
        ("C".to_owned(), String::new()),
    ]);
    let mut expected = after.digests();
    expected.insert("B".to_owned(), before.digests()["B"]);
    expected.remove("C");
    assert_eq!(
        running_after(before.digests(), &after, Some(&held)),
        expected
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
    let said = swap(&mut fake, &running, &next).map(|swapped| swapped.said);
    assert_eq!(said, Ok("redefined=1 added=3".to_owned()));
    assert_eq!(fake.redefined, vec!["Loaded".to_owned()]);
    assert_eq!(fake.defined, vec!["Generated", "Super", "Sub"]);
}

#[test]
fn a_class_whose_supertype_never_comes_is_held_and_the_rest_swaps() {
    let running = built(&[("Loaded", b"1")]).digests();
    let next = built(&[("Loaded", b"2"), ("Sub", b"1")]);
    let mut fake = Fake::default();
    fake.loaded.insert("Loaded".into(), vec!["Loaded".into()]);
    fake.needs.insert("Sub".into(), "Gone".into());
    let swapped = swap(&mut fake, &running, &next).unwrap();
    assert_eq!(swapped.said, "redefined=1 added=0 held=1");
    assert!(swapped.held["Sub"].starts_with("needs a class that is not there: Gone"));
    assert_eq!(fake.redefined, vec!["Loaded".to_owned()]);
}

#[test]
fn a_class_the_jvm_refuses_holds_itself_and_its_users_alone() {
    let running = built(&[("a/User", b"1"), ("a/Other", b"1"), ("a/Bad", b"1")]).digests();
    let user = class_file(&["a/User", "(La/New;)V"]);
    let other = class_file(&["a/Other", "x"]);
    let next = built(&[
        ("a/User", &user),
        ("a/Other", &other),
        ("a/Bad", b"2"),
        ("a/New", b"1"),
        ("a/Fine", b"1"),
    ]);
    let mut fake = Fake::default();
    for name in ["a/User", "a/Other", "a/Bad"] {
        fake.loaded.insert(name.into(), vec![name.into()]);
    }
    fake.refused
        .extend(["a/New".to_owned(), "a/Bad".to_owned()]);
    let swapped = swap(&mut fake, &running, &next).unwrap();
    assert_eq!(
        swapped.held.keys().collect::<Vec<_>>(),
        ["a/Bad", "a/New", "a/User"]
    );
    assert_eq!(swapped.held["a/User"], "uses a.New, which waits");
    assert!(
        swapped.held["a/New"].contains("VerifyError"),
        "{:?}",
        swapped.held
    );
    assert!(
        swapped.held["a/Bad"].contains("FAILS_VERIFICATION"),
        "{:?}",
        swapped.held
    );
    assert_eq!(fake.defined, vec!["a/Fine"]);
    assert_eq!(fake.redefined, vec!["a/Other".to_owned()]);
    assert_eq!(swapped.said, "redefined=1 added=1 held=3");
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
