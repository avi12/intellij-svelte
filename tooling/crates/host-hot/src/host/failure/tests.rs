use crate::host::failure::*;

const KOTLIN: &str = include_str!(
    "../../../../../../host/src/main/kotlin/com/avi12/intellijsvelte/dev/compat/SwapFailure.kt"
);
const AGENT: &str = include_str!("../../../../../../host/src/hotswap/java/HotSwapAgent.java");
const SWAP: &str = include_str!("../../../../../../host/src/hotswap/java/HotSwapSwap.java");

fn read(name: &str) -> serde_json::Result<Failure> {
    serde_json::from_value(serde_json::json!({ "reason": name, "detail": "x" }))
}

#[test]
fn every_name_the_host_writes_is_read() {
    for name in ["apiMissing", "applyFailed"] {
        assert!(KOTLIN.contains(&format!("(\"{name}\")")));
        assert!(read(name).is_ok());
    }
}

#[test]
fn every_answer_of_the_agent_has_its_reason() {
    let cases = [
        ("redefinitionUnsupported", Reason::RedefinitionUnsupported),
        ("reflectionDenied", Reason::ReflectionDenied),
        ("redefinitionFailed", Reason::RedefinitionFailed),
    ];
    for (name, reason) in cases {
        assert!(AGENT.contains(name) || SWAP.contains(name));
        let said = format!("{name} some detail");
        assert_eq!(
            Failure::of_agent(&said),
            Some(Failure::new(reason, "some detail"))
        );
    }
    assert_eq!(Failure::of_agent("pluginNotLoaded yet"), None);
    let unknown = Failure::of_agent("java.lang.LinkageError: x");
    assert_eq!(
        unknown.map(|found| found.reason),
        Some(Reason::RedefinitionFailed)
    );
}

#[test]
fn the_message_says_what_which_build_and_the_step() {
    let failure = Failure::new(Reason::ApiMissing, "ClassPath.reset/1");
    let said = failure.message("WS-1.2", Ide::Sandbox);
    for part in [
        "lacks an API",
        "ClassPath.reset/1",
        "WS-1.2",
        "old code",
        "run it again",
    ] {
        assert!(said.contains(part), "{said}");
    }
    let attached = failure.message("WS-1.2", Ide::Attached);
    assert!(attached.contains("quit it"), "{attached}");
}

#[test]
fn the_build_is_read_from_the_ide() -> std::io::Result<()> {
    let folder = tempfile::tempdir()?;
    assert_eq!(ide_build(Some(folder.path())), "unknown");
    std::fs::write(folder.path().join("build.txt"), "WS-263.1\n")?;
    assert_eq!(ide_build(Some(folder.path())), "WS-263.1");
    Ok(())
}

#[test]
fn code_that_does_not_build_asks_for_a_fix_and_no_restart() {
    let failure = Failure::new(Reason::UserCodeFailed, "Greeter.java:3 ';' expected");
    let message = failure.message("WS-1", Ide::Sandbox);
    assert!(message.contains("did not compile or resolve (Greeter.java:3 ';' expected)"));
    assert!(message.contains("fix the error and save"));
    assert!(!message.contains("Ctrl+C"));
}

#[test]
fn a_notice_holds_no_terminal_colour_codes() {
    let failure = Failure::new(
        Reason::UserCodeFailed,
        "\u{1b}[1;31merror\u{1b}[0m: [x] is \u{1b}[38;5;9mmissing\u{1b}[m",
    );

    let message = failure.message("263", Ide::Sandbox);

    assert!(message.contains("(error: [x] is missing)"), "{message}");
}

#[test]
fn held_classes_say_the_rest_arrived_and_the_one_step() {
    let failure = Failure::new(Reason::ClassesHeld, "  A: schema");
    let said = failure.message("WS-1", Ide::Sandbox);
    assert!(said.contains("The rest was applied"), "{said}");
    assert!(
        said.contains("restart the IDE yourself when convenient"),
        "{said}"
    );
}
