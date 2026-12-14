use std::fs;

use crate::environment::machine::windows_machine;
use crate::environment::vm_options::*;
use crate::javascript::path::join;

const OURS: &str =
    r"-agentpath:C:\ide\intellij-svelte-hotswap\agent-1.dll=C:\ide\intellij-svelte-hotswap";
const OLD: &str =
    r"-javaagent:C:\ide\intellij-svelte-hotswap\agent-5.jar=C:\ide\intellij-svelte-hotswap";

#[test]
fn a_java_agent_line_of_ours_is_replaced_in_place() {
    let text = format!("-Xmx2048m\n{OLD}\n-Dfoo=bar\n");
    let found = with_agent_line(&text, OURS).unwrap();
    assert_eq!(found, format!("-Xmx2048m\n{OURS}\n-Dfoo=bar\n"));
}

#[test]
fn a_text_that_holds_the_line_is_left_alone() {
    let once = with_agent_line("-Xmx2048m", OURS).unwrap();
    assert_eq!(once, format!("-Xmx2048m\n{OURS}"));
    assert_eq!(with_agent_line(&once, OURS), None);
}

#[test]
fn foreign_agents_and_lines_stay_and_extra_lines_of_ours_go() {
    let foreign = r"-javaagent:C:\tools\other-agent.jar";
    let text = format!("{foreign}\n{OLD}\n-ea\n{OURS}\n");
    let found = with_agent_line(&text, OURS).unwrap();
    assert_eq!(found, format!("{foreign}\n{OURS}\n-ea\n"));
    assert_eq!(our_lines(&text), [OLD, OURS]);
}

#[test]
fn line_endings_are_kept() {
    let text = format!("-Xmx2048m\r\n{OLD}\r\n");
    assert_eq!(
        with_agent_line(&text, OURS).unwrap(),
        format!("-Xmx2048m\r\n{OURS}\r\n")
    );
    assert_eq!(
        with_agent_line("-Xmx2048m\r\n", OURS).unwrap(),
        format!("-Xmx2048m\r\n{OURS}\r\n")
    );
    assert_eq!(with_agent_line("", OURS).unwrap(), format!("{OURS}\n"));
}

#[test]
fn the_ides_file_is_rewritten_once_with_a_backup_and_the_agent_beside_it() {
    let folder = tempfile::tempdir().unwrap();
    let root = folder.path().to_str().unwrap();
    let ide_home = join(&[root, "ide"]);
    fs::create_dir_all(join(&[&ide_home, "bin"])).unwrap();
    let info = r#"{"name":"WebStorm","buildNumber":"263.1","dataDirectoryName":"WebStorm2026.3","envVarBaseName":"WEBIDE","launch":[{"os":"Windows","vmOptionsFilePath":"bin/webstorm64.exe.vmoptions"}]}"#;
    fs::write(join(&[&ide_home, "product-info.json"]), info).unwrap();
    let settings = join(&[root, "JetBrains", "WebStorm2026.3"]);
    fs::create_dir_all(&settings).unwrap();
    let file = join(&[&settings, "webstorm64.exe.vmoptions"]);
    let hotswap = join(&[&settings, "intellij-svelte-hotswap"]);
    let legacy = format!(r"-javaagent:{hotswap}\agent-5.jar={hotswap}");
    fs::write(&file, format!("-Xmx2048m\r\n{legacy}")).unwrap();
    let agent = join(&[root, "agent-1.dll"]);
    fs::write(&agent, "agent").unwrap();
    let input = HotswapInput {
        ide_home,
        machine: windows_machine(root, &[("APPDATA", root)]),
        plugins_folder: join(&[&settings, "plugins"]),
        plugin_name: "first".to_owned(),
        agent,
    };

    let first = hotswap_vm_options(&input).unwrap();
    let root = hotswap;
    let exchange = join(&[&root, "first"]);
    let copy = join(&[&root, "agent-1.dll"]);
    assert_eq!(first.line, format!("-agentpath:{copy}={exchange}"));
    assert_eq!(first.before, std::slice::from_ref(&legacy));
    assert!(first.is_changed);
    assert_eq!(fs::read_to_string(&copy).unwrap(), "agent");
    assert_eq!(
        fs::read_to_string(&file).unwrap(),
        format!("-Xmx2048m\r\n{}", first.line)
    );
    let backup = format!("{file}.intellij-svelte.bak");
    assert_eq!(
        fs::read_to_string(&backup).unwrap(),
        format!("-Xmx2048m\r\n{legacy}")
    );

    let second = hotswap_vm_options(&input).unwrap();
    assert!(!second.is_changed);
    assert_eq!(second.before, [first.line]);

    // A second plugin of the same IDE adds its own exchange folder and keeps the first
    let other = HotswapInput {
        plugin_name: "second".to_owned(),
        ..input
    };
    let both = hotswap_vm_options(&other).unwrap();
    let list =
        exchange_option(&[exchange.clone().into(), join(&[&root, "second"]).into()]).unwrap();
    assert_eq!(
        both.line,
        format!("-agentpath:{copy}={}", list.to_string_lossy())
    );
    assert_eq!(both.before, [second.before[0].clone()]);
    assert!(both.is_changed);
    assert!(!hotswap_vm_options(&other).unwrap().is_changed);
}
