use crate::host::descriptor::restart_reason;
use crate::host::plan::*;
use crate::host::snapshot::{is_applied_script, Snapshot};

const DESCRIPTOR: &str = "src/main/resources/META-INF/plugin.xml";
const PLATFORM: &str = "com.intellij.modules.platform";

fn descriptor(depends: &str, action: &str, extension: &str) -> String {
    format!(
        "<idea-plugin>\n  <id>com.example</id>\n  <depends>{depends}</depends>\n  \
         <extensions defaultExtensionNs=\"com.intellij\">\n    <{extension} id=\"x\"/>\n  \
         </extensions>\n  <actions>\n    <action id=\"a\" text=\"{action}\"/>\n  </actions>\n\
         </idea-plugin>"
    )
}

fn walk(action: &str) -> String {
    descriptor(PLATFORM, action, "toolWindow")
}

fn is_non_dynamic(point: &str) -> bool {
    point == "com.intellij.projectService"
}

fn host(files: &[&str], digest: u64, descriptor: &str) -> Host {
    Host {
        snapshot: files
            .iter()
            .map(|&file| (file.to_owned(), digest))
            .collect::<Snapshot>(),
        descriptor: descriptor.to_owned(),
        ..Host::default()
    }
}

/// A plan from every file changing, each descriptor given.
fn changed(files: &[&str], descriptors: (&str, &str), can_apply: bool) -> Plan {
    plan(
        &host(files, 1, descriptors.0),
        &host(files, 2, descriptors.1),
        &is_non_dynamic,
        can_apply,
    )
}

#[test]
fn nothing_changed_needs_nothing() {
    let same = host(&["src/A.kt"], 1, "");
    let found = plan(&same, &same, &is_non_dynamic, false);
    assert_eq!(found.action, Action::None);
}

#[test]
fn a_code_and_action_text_change_asks_for_a_restart() {
    let (before, after) = (walk("Walk"), walk("Walk differently"));
    let found = changed(&["src/A.kt", DESCRIPTOR], (&before, &after), false);
    let Action::Restart { reason } = found.action else {
        panic!("{:?}", found.action);
    };
    assert!(reason.contains("descriptor it read at start"));
}

#[test]
fn a_new_dependency_or_non_dynamic_point_needs_a_restart() {
    let before = walk("Walk");
    let after = |depends, extension| descriptor(depends, "Walk", extension);
    let reason = |after: &str| restart_reason(&before, after, &is_non_dynamic, false);
    let dependency = reason(&after("com.intellij.modules.jcef", "toolWindow")).unwrap();
    assert!(dependency.contains("plugins it depends on"));
    let point = reason(&after(PLATFORM, "projectService")).unwrap();
    assert!(point.contains("com.intellij.projectService"));
    assert_eq!(reason(&after(PLATFORM, "notificationGroup")), None);
}

#[test]
fn a_descriptor_only_change_restarts_attached_and_applies_in_a_sandbox() {
    let (before, after) = (walk("Walk"), walk("Walk again"));
    let attached = changed(&[DESCRIPTOR], (&before, &after), false);
    assert!(matches!(attached.action, Action::Restart { .. }));
    let sandbox = changed(&[DESCRIPTOR], (&before, &after), true);
    assert_eq!(sandbox.action, Action::Apply);
}

#[test]
fn theme_files_apply_live_and_code_beside_them_is_swapped() {
    let themes = [
        "src/main/resources/themes/dusk.theme.json",
        "src/main/resources/colorSchemes/dusk.xml",
    ];
    assert_eq!(changed(&themes, ("", ""), false).action, Action::Live);
    let with_code = changed(&[themes[0], "src/main/kotlin/A.kt"], ("", ""), false);
    assert_eq!(with_code.action, Action::Swap { is_applied: false });
}

#[test]
fn a_sandbox_applies_descriptor_settings_and_icons_and_swaps_code_beside_them() {
    let mut files = vec![
        DESCRIPTOR,
        "src/main/resources/intellij-svelte-dev.json",
        "src/main/resources/intellij-svelte.properties",
        "src/main/resources/icons/run.svg",
    ];
    let before = walk("Walk");
    let after = descriptor("com.intellij.modules.lang", "Walk", "toolWindow");
    let sandbox = changed(&files, (&before, &after), true);
    assert_eq!(sandbox.action, Action::Apply);
    let attached = changed(&files, (&before, &after), false);
    assert!(matches!(attached.action, Action::Restart { .. }));
    files.push("src/main/kotlin/Shim.kt");
    let swap = changed(&files, (&before, &after), true);
    assert_eq!(swap.action, Action::Swap { is_applied: true });
}

#[test]
fn a_sandbox_applies_an_optional_descriptor_resources_and_languages() {
    for file in [
        "src/main/resources/META-INF/optional.xml",
        "src/main/resources/fileTemplates/Toy.ft",
        "app/textmate/toy/toy.tmLanguage.json",
        "app/lsp/toy/server.mjs",
    ] {
        let found = changed(&[file], ("", ""), true);
        assert_eq!(found.action, Action::Apply, "{file}");
    }
}

#[test]
fn host_code_alone_is_swapped_and_a_resource_beside_it_is_pending() {
    let code = changed(&["src/main/kotlin/A.kt"], ("", ""), false);
    assert_eq!(code.action, Action::Swap { is_applied: false });
    let files = [
        "src/main/kotlin/A.kt",
        "src/main/resources/intellij-svelte.properties",
    ];
    let with_resource = changed(&files, ("", ""), false);
    assert_eq!(with_resource.action, Action::Pending);
    assert_eq!(with_resource.applied(), Vec::<String>::new());
}

#[test]
fn a_pending_change_names_the_files_that_forced_it() {
    let after = descriptor("org.jetbrains.plugins.textmate", "Walk", "toolWindow");
    let files = [DESCRIPTOR, "gradle/wrapper/gradle-wrapper.properties"];
    let found = changed(&files, (&walk("Walk"), &after), true);
    assert_eq!(found.action, Action::Pending);
    assert_eq!(
        found.forced_by,
        ["gradle/wrapper/gradle-wrapper.properties"]
    );
}

#[test]
fn a_pending_change_with_a_changed_jar_descriptor_is_a_restart() {
    let files = [DESCRIPTOR, "gradle/wrapper/gradle-wrapper.properties"];
    let found = changed(&files, (&walk("Walk"), &walk("Walk again")), true);
    assert!(matches!(found.action, Action::Restart { .. }));
}

#[test]
fn an_edit_of_the_build_script_swaps_what_it_compiles() {
    let found = changed(&["build.gradle.kts"], ("", ""), true);
    assert_eq!(found.action, Action::Swap { is_applied: false });
}

#[test]
fn an_edit_of_an_applied_build_script_swaps_what_it_compiles() {
    let found = changed(&["gradle/tests.gradle.kts"], ("", ""), true);
    assert_eq!(found.action, Action::Swap { is_applied: false });
}

#[test]
fn an_edit_of_the_wrapper_beside_the_scripts_is_no_code() {
    assert!(!is_applied_script(
        "gradle/wrapper/gradle-wrapper.properties"
    ));
    assert!(!is_applied_script("gradle/notes.txt"));
    assert!(is_applied_script("gradle/dev-run.gradle.kts"));
}

#[test]
fn a_languages_classes_and_classpath_are_swapped_in() {
    let files = [
        "gradle.properties",
        "src/main/kotlin/com/avi12/intellijsvelte/generated/ToyLanguage.kt",
        "src/main/resources/intellij-svelte-dev.json",
    ];
    let found = changed(&files, ("", ""), true);
    assert_eq!(found.action, Action::Swap { is_applied: true });
}

// A theme that appears or goes changes plugin.xml, the ids the host reads and its own files
#[test]
fn a_sandbox_applies_a_theme_added_or_removed() {
    let files = [
        DESCRIPTOR,
        "src/main/resources/intellij-svelte.properties",
        "src/main/resources/themes/ember.theme.json",
        "src/main/resources/colorSchemes/ember.xml",
    ];
    let without = walk("Walk");
    let with = without.replace(
        "<toolWindow id=\"x\"/>",
        "<toolWindow id=\"x\"/><themeProvider id=\"ember\" path=\"/themes/ember.theme.json\"/>",
    );
    for (before, after) in [(&without, &with), (&with, &without)] {
        let found = changed(&files, (before, after), true);
        assert_eq!(found.action, Action::Apply);
    }
}

/// What `prepare --dev` writes for a `.run.ts` entrypoint: generated classes, contributions, properties.
#[test]
fn a_sandbox_never_reloads_for_an_added_edited_or_removed_run_configuration() {
    let files = [
        "src/main/kotlin/com/avi12/intellijsvelte/generated/ARunConfigurationType.kt",
        "src/main/resources/intellij-svelte-dev.json",
        "src/main/resources/intellij-svelte.properties",
    ];
    let (none, added) = (host(&[], 1, ""), host(&files, 1, ""));
    let action = |before, after| plan(before, after, &is_non_dynamic, true).action;
    assert_eq!(action(&none, &added), Action::Swap { is_applied: true });
    assert_eq!(action(&added, &none), Action::Swap { is_applied: true });
    assert_eq!(changed(&[files[2]], ("", ""), true).action, Action::Apply);
}

const GRAMMAR_TABLES: &str = "src/main/resources/grammars/toy.json";
const GRAMMAR_CLASSES: &str = "src/main/kotlin/com/avi12/intellijsvelte/generated/ToyGrammar.kt";
const CONTRIBUTIONS: &str = "src/main/resources/intellij-svelte-dev.json";

#[test]
fn an_edited_grammar_applies_as_data() {
    let walk = walk("Walk");
    let found = changed(&[GRAMMAR_TABLES], (&walk, &walk), true);
    assert_eq!(found.action, Action::Apply);
    assert_eq!(found.applied(), [GRAMMAR_TABLES]);
}

#[test]
fn an_added_or_removed_grammar_swaps_its_classes_and_applies_the_rest() {
    let walk = walk("Walk");
    let files = [GRAMMAR_TABLES, GRAMMAR_CLASSES, CONTRIBUTIONS];
    let found = changed(&files, (&walk, &walk), true);
    assert_eq!(found.action, Action::Swap { is_applied: true });
}

#[test]
fn a_new_vendor_or_description_is_said_and_stops_nothing() {
    let before = format!(
        "<vendor>A</vendor>
<description>1</description>
{}",
        walk("t")
    );
    let after = format!(
        "<vendor>B</vendor>
<description>2</description>
{}",
        walk("t")
    );
    let found = changed(&[DESCRIPTOR], (&before, &after), true);
    assert_eq!(found.stale_identity, ["vendor", "description"]);
    assert_eq!(found.action, Action::Apply);
}

#[test]
fn an_added_upgraded_or_edited_library_needs_nothing_but_preparing() {
    let files = ["src/user/dependencies.txt", "src/user/sources/A.kt"];
    let found = changed(&files, ("", ""), true);
    assert_eq!(found.action, Action::UserCode);
    assert!(!found.has_code());
    let (none, one) = (host(&[], 1, ""), host(&["src/user/jars/a.jar"], 1, ""));
    for (before, after) in [(&none, &one), (&one, &none)] {
        let found = plan(before, after, &is_non_dynamic, true);
        assert_eq!(found.action, Action::UserCode);
    }
}

#[test]
fn a_library_change_leaves_the_rest_of_an_edit_as_it_was() {
    let files = ["src/main/kotlin/A.kt", "src/user/sources/A.java"];
    let found = changed(&files, ("", ""), true);
    assert_eq!(found.action, Action::Swap { is_applied: false });
}

#[test]
fn what_no_running_plugin_holds_asks_for_nothing() {
    let walk = walk("Walk");
    let plan = changed(
        &[
            "src/test/kotlin/com/example/OverflowTooltipLabelTest.kt",
            "src/test/resources/sample.txt",
            "src/testFixtures/kotlin/Fixture.kt",
        ],
        (&walk, &walk),
        true,
    );
    assert_eq!(plan.action, Action::None);
    assert_eq!(plan.changed, Vec::<String>::new());
}

#[test]
fn every_folder_of_the_main_source_set_is_code() {
    let walk = walk("Walk");
    let plan = changed(
        &[
            "src/css/kotlin/Sheet.kt",
            "src/jcef/kotlin/Browser.kt",
            "src/nojcef/kotlin/Browser.kt",
        ],
        (&walk, &walk),
        true,
    );
    assert_eq!(plan.action, Action::Swap { is_applied: false });
}

#[test]
fn a_changed_file_of_any_extra_source_set_is_swapped() {
    let walk = walk("Walk");
    let plan = changed(
        &["src/terminal/kotlin/com/a/terminal/TerminalIds.kt"],
        (&walk, &walk),
        true,
    );
    assert_eq!(plan.action, Action::Swap { is_applied: false });
    assert_eq!(plan.forced_by, Vec::<String>::new());
}

#[test]
fn a_new_file_of_an_extra_source_set_is_swapped() {
    let walk = walk("Walk");
    let before = host(&[], 1, &walk);
    let after = host(&["src/noterminal/kotlin/com/a/Terminal.kt"], 1, &walk);
    let plan = plan(&before, &after, &is_non_dynamic, true);
    assert_eq!(plan.action, Action::Swap { is_applied: false });
}

#[test]
fn the_test_source_sets_are_no_code() {
    assert!(!is_source_set_file("src/test/kotlin/A.kt"));
    assert!(!is_source_set_file("src/testFixtures/kotlin/A.kt"));
    assert!(!is_source_set_file("src/terminal/resources/A.kt"));
}

#[test]
fn a_new_optional_dependency_beside_a_properties_change_is_swapped() {
    let before = descriptor(PLATFORM, "Walk", "toolWindow");
    let after = format!(
        "{before}
<!-- optional --><depends optional=\"true\"          config-file=\"terminal.xml\">org.jetbrains.plugins.terminal</depends>"
    );
    let plan = changed(
        &["gradle.properties", "src/terminal/kotlin/com/a/T.kt"],
        (&before, &after),
        true,
    );
    assert_eq!(plan.action, Action::Swap { is_applied: false });
}

#[test]
fn a_revert_after_a_partial_swap_is_swapped_again() {
    let running = host(&["src/main/kotlin/A.kt"], 1, "");
    let attempted = host(&["src/main/kotlin/A.kt"], 2, "");
    // The bug: compared with what it was asked to run, the reverted source needs nothing
    assert_eq!(
        plan(&running, &running, &is_non_dynamic, true).action,
        Action::None
    );
    let none = |partial| plan_for_ide(&running, partial, &running, &is_non_dynamic, true);
    assert_eq!(none(None).action, Action::None);
    let reverted = none(Some(&attempted));
    assert_eq!(reverted.action, Action::Swap { is_applied: false });
    assert!(reverted.has_code());
}

#[test]
fn a_new_dark_icon_applies_live_and_is_built_into_the_installed_plugin() {
    let walk = walk("Walk");
    let light = "src/main/resources/icons/toolwindow.svg";
    let dark = "src/main/resources/icons/toolwindow_dark.svg";
    let found = plan(
        &host(&[light], 1, &walk),
        &host(&[light, dark], 1, &walk),
        &is_non_dynamic,
        true,
    );
    assert_eq!(found.action, Action::Apply);
    assert!(found.action.leaves_install_behind());
    assert!(!Action::Swap { is_applied: false }.leaves_install_behind());
}

#[test]
fn a_file_of_a_folder_the_build_compiles_is_swapped_wherever_it_is() {
    let with_folder = |digest| Host {
        code_folders: vec!["generated/kotlin".to_owned()],
        ..host(&["generated/kotlin/A.kt"], digest, "")
    };
    let found = plan(&with_folder(1), &with_folder(2), &is_non_dynamic, true);
    assert_eq!(found.action, Action::Swap { is_applied: false });
    assert!(found.has_code());
}

#[test]
fn every_resource_a_plugin_edit_writes_applies_live_in_a_sandbox() {
    for file in [
        // i18n catalogs, as the bundle the host reads
        "src/main/resources/messages/Bundle.properties",
        "src/main/resources/messages/Bundle_he.properties",
        // file templates, icons and the settings the host reads from disk
        "src/main/resources/fileTemplates/Todo.ft",
        "src/main/resources/icons/walkthrough_dark.svg",
        "src/main/resources/intellij-svelte.properties",
    ] {
        let found = changed(&[file], ("", ""), true);
        assert_eq!(found.action, Action::Apply, "{file}");
        assert!(found.forced_by.is_empty(), "{file}");
    }
}

#[test]
fn a_module_dependency_the_jar_gains_is_linked_like_a_plugin_one() {
    let files = [DESCRIPTOR, "gradle/wrapper/gradle-wrapper.properties"];
    let after = walk("Walk").replace(
        "</idea-plugin>",
        "  <dependencies>\n    <module name=\"intellij.platform.searchEverywhere\"/>\n  </dependencies>\n</idea-plugin>",
    );
    let found = changed(&files, (&walk("Walk"), &after), true);
    assert_eq!(found.action, Action::Pending);
    assert!(
        restart_reason(&walk("Walk"), &after, &is_non_dynamic, false)
            .is_some_and(|reason| reason.starts_with("the modules it depends on"))
    );
}
