//! The run, with a small program of its own standing in for the server and for the rebuilt loop.

use std::ffi::OsString;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, ExitCode};
use std::sync::mpsc::{self, Sender};
use std::sync::OnceLock;
use std::thread;
use std::time::{Duration, Instant, SystemTime};

use crate::command::{self, Mode, Options};
use crate::session::{run, Event};

/// Logs its flags to the file `--log=` names, ends with `--exit=`'s code at once, else waits for
/// the end of its input.
const FAKE: &str = r#"
use std::io::{Read, Write};
fn main() {
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    let value = |name: &str| arguments.iter().find_map(|found| found.strip_prefix(name));
    let log = value("--log=").unwrap().to_owned();
    let say = |line: &str| {
        let mut file = std::fs::File::options().append(true).create(true).open(&log).unwrap();
        writeln!(file, "{line}").unwrap();
    };
    let flags = ["--supervised", "--adopt", "--successor"];
    let said: Vec<&str> = arguments.iter().map(String::as_str)
        .filter(|found| flags.contains(found)).collect();
    let has = |name: &str| arguments.iter().any(|found| found == name);
    let leaf = if has("--leaf") { " leaf" } else { "" };
    say(format!("start {}{leaf}", said.join(" ")).trim_end());
    if has("--successor") && (has("--relay") || value("--relay=").is_some()) && !has("--leaf") {
        // A successor that is replaced in turn: starts the next with its own input, names it, leaves
        let exe = std::env::current_exe().unwrap();
        // `--relay=N` hands over N times before the latest program; plain `--relay` once
        let hops: u32 = value("--relay=").map_or(1, |hops| hops.parse().unwrap());
        let mut kept: Vec<String> = arguments.iter()
            .filter(|found| !found.starts_with("--relay")).cloned().collect();
        if hops > 1 { kept.push(format!("--relay={}", hops - 1)); } else { kept.push("--relay".into()); }
        let mut command = std::process::Command::new(&exe);
        command.args(&kept).stdin(std::process::Stdio::inherit());
        if hops <= 1 { command.arg("--leaf"); }
        let next = command.spawn().unwrap();
        say("handover");
        let at = arguments.iter().position(|found| found == "--anchor").unwrap();
        let anchor = &arguments[at + 1];
        let folder = exe.parent().unwrap().join("chain");
        std::fs::create_dir_all(&folder).unwrap();
        let file = folder.join(format!("{anchor}.current"));
        std::fs::write(folder.join("pending"), next.id().to_string()).unwrap();
        std::fs::rename(folder.join("pending"), file).unwrap();
        std::process::exit(75);
    }
    // A first server, or a successor, that fails once, as a build that cannot run does
    let fails = (has("--successor") || !has("--adopt")) && !has("--leaf");
    if let (true, Some(code)) = (fails, value("--fail-first=")) {
        if !has("--successor") { std::process::exit(code.parse().unwrap()); }
    }
    if let (true, Some(code)) = (has("--successor"), value("--fail-successor=")) {
        std::process::exit(code.parse().unwrap());
    }
    if let Some(code) = value("--exit=") {
        std::process::exit(code.parse().unwrap());
    }
    let read = std::io::stdin().read_to_end(&mut Vec::new());
    if let Err(error) = &read { say(&format!("input error {error}")); }
    say(&format!("exit{leaf}"));
    if has("--leaf") {
        // The latest program says how it ended, for the first to end the same way
        let at = arguments.iter().position(|found| found == "--anchor").unwrap();
        let exe = std::env::current_exe().unwrap();
        let file = exe.parent().unwrap().join("chain").join(format!("{}.code", arguments[at + 1]));
        std::fs::write(file, "4").unwrap();
        std::process::exit(4);
    }
}
"#;
/// How long the first process is given to end before it is taken to have ended too early.
const SETTLE: Duration = Duration::from_millis(500);
const PATIENCE: Duration = Duration::from_secs(60);
const LOG_POLL: Duration = Duration::from_millis(20);
/// How far ahead a rebuilt binary is dated, so that its time differs.
const LATER: Duration = Duration::from_secs(60);
/// The lines of the log once one program left and the next started.
const REPLACED_LINES: usize = 3;
const FAILURE_CODE: u8 = 3;
/// What the fake latest program ends with.
const LEAF_CODE: u8 = 4;

fn executable(name: &str) -> String {
    format!("{name}{}", std::env::consts::EXE_SUFFIX)
}

fn fake() -> &'static Path {
    static BUILT: OnceLock<(tempfile::TempDir, PathBuf)> = OnceLock::new();
    let (_, program) = BUILT.get_or_init(|| {
        let folder = tempfile::tempdir().unwrap();
        let source = folder.path().join("fake.rs");
        fs::write(&source, FAKE).unwrap();
        let program = folder.path().join(executable("fake"));
        let mut rustc = Command::new("rustc");
        rustc.arg(&source).arg("-o").arg(&program);
        assert!(rustc.status().unwrap().success());
        (folder, program)
    });
    program
}

struct Workspace {
    folder: tempfile::TempDir,
}

impl Workspace {
    fn new() -> Self {
        let workspace = Self {
            folder: tempfile::tempdir().unwrap(),
        };
        fs::create_dir_all(workspace.path("target/release")).unwrap();
        fs::create_dir_all(workspace.path("tooling/crates/intellij-dev")).unwrap();
        fs::copy(fake(), workspace.server()).unwrap();
        workspace
    }

    fn path(&self, relative: &str) -> PathBuf {
        self.folder.path().join(relative)
    }

    fn server(&self) -> PathBuf {
        self.path("target/release").join(executable("server"))
    }

    fn options(&self, mode: Mode, extra: &[&str]) -> Options {
        let name = match mode {
            Mode::Dev => "dev",
            Mode::Pages => "pages",
        };
        let mut arguments: Vec<OsString> = vec![
            name.into(),
            "--server".into(),
            self.server().into(),
            "--workspace".into(),
            self.folder.path().into(),
            "--rebuild-server".into(),
            "--rebuild-self".into(),
            "--".into(),
            format!("--log={}", self.path("log").display()).into(),
        ];
        arguments.extend(extra.iter().map(OsString::from));
        command::parse(arguments).unwrap()
    }

    fn log(&self) -> Vec<String> {
        let text = fs::read_to_string(self.path("log")).unwrap_or_default();
        text.lines().map(str::to_owned).collect()
    }

    fn wait_for_lines(&self, count: usize) {
        let started = Instant::now();
        loop {
            let is_there = self.log().len() >= count;
            if is_there {
                return;
            }
            assert!(started.elapsed() < PATIENCE, "log: {:?}", self.log());
            thread::sleep(LOG_POLL);
        }
    }
}

fn running(
    options: Options,
    cargo: impl FnMut(&str) -> bool + Send + 'static,
) -> (Sender<Event>, thread::JoinHandle<ExitCode>) {
    let (sender, events) = mpsc::channel();
    let handle = thread::spawn(move || run(&options, &events, cargo).unwrap());
    (sender, handle)
}

fn assert_succeeded(handle: thread::JoinHandle<ExitCode>) {
    assert_code(handle, ExitCode::SUCCESS);
}

/// `ExitCode` compares only through its debug form.
fn assert_code(handle: thread::JoinHandle<ExitCode>, expected: ExitCode) {
    let code = handle.join().unwrap();
    assert_eq!(format!("{code:?}"), format!("{expected:?}"));
}

fn touch(file: &Path) -> bool {
    let later = SystemTime::now() + LATER;
    let opened = fs::File::options().write(true).open(file);
    opened.is_ok_and(|found| found.set_modified(later).is_ok())
}

#[test]
fn a_rebuilt_server_replaces_the_one_that_runs_once_it_is_gone() {
    let workspace = Workspace::new();
    let server = workspace.server();
    let options = workspace.options(Mode::Dev, &[]);
    let (events, handle) = running(options, move |_| touch(&server));
    workspace.wait_for_lines(1);
    events.send(Event::Edited).unwrap();
    workspace.wait_for_lines(REPLACED_LINES);
    events.send(Event::InputEnded).unwrap();
    assert_succeeded(handle);
    assert_eq!(
        workspace.log(),
        [
            "start --supervised",
            "exit",
            "start --supervised --adopt",
            "exit"
        ]
    );
}

#[test]
fn a_server_that_did_not_build_or_did_not_change_is_kept() {
    let workspace = Workspace::new();
    let (built, builds) = mpsc::channel();
    let mut runs = 0;
    let options = workspace.options(Mode::Pages, &[]);
    let (events, handle) = running(options, move |_| {
        runs += 1;
        built.send(()).unwrap();
        // The first build fails, the second writes nothing
        runs > 1
    });
    workspace.wait_for_lines(1);
    for _ in 0..2 {
        events.send(Event::Edited).unwrap();
        builds.recv_timeout(PATIENCE).unwrap();
    }
    events.send(Event::InputEnded).unwrap();
    assert_succeeded(handle);
    assert_eq!(workspace.log(), ["start", "exit"]);
}

#[test]
fn ends_when_the_server_ends_well() {
    let workspace = Workspace::new();
    let options = workspace.options(Mode::Pages, &["--exit=0"]);
    let (_events, handle) = running(options, |_| false);
    assert_succeeded(handle);
}

#[test]
fn a_server_that_fails_on_its_own_starts_again_and_the_run_goes_on() {
    let workspace = Workspace::new();
    let fail = format!("--fail-first={FAILURE_CODE}");
    let options = workspace.options(Mode::Dev, &[&fail]);
    let (events, handle) = running(options, |_| false);
    workspace.wait_for_lines(2);
    events.send(Event::InputEnded).unwrap();
    assert_succeeded(handle);
    assert_eq!(
        workspace.log(),
        ["start --supervised", "start --supervised --adopt", "exit"]
    );
}

#[test]
fn a_successor_that_fails_leaves_the_run_with_the_server_it_had() {
    let workspace = Workspace::new();
    let own = workspace
        .path("target/release")
        .join(executable("intellij-dev"));
    fs::copy(fake(), &own).unwrap();
    let fail = format!("--fail-successor={FAILURE_CODE}");
    let options = workspace.options(Mode::Dev, &[&fail]);
    let (events, handle) = running(options, move |package| {
        package != "intellij-dev" || fs::copy(fake(), &own).is_ok()
    });
    workspace.wait_for_lines(1);
    fs::write(workspace.path("tooling/crates/intellij-dev/lib.rs"), "new").unwrap();
    events.send(Event::Edited).unwrap();
    // The server leaves, the successor fails at once, and the server starts again
    workspace.wait_for_lines(REPLACED_LINES + 1);
    events.send(Event::InputEnded).unwrap();
    assert_succeeded(handle);
    assert_eq!(
        workspace.log(),
        [
            "start --supervised",
            "exit",
            "start --successor",
            "start --supervised --adopt",
            "exit"
        ]
    );
}

#[test]
fn an_edit_of_its_own_sources_hands_the_run_to_the_new_build() {
    let workspace = Workspace::new();
    let own = workspace
        .path("target/release")
        .join(executable("intellij-dev"));
    fs::copy(fake(), &own).unwrap();
    let options = workspace.options(Mode::Dev, &[]);
    let (events, handle) = running(options, move |package| {
        package != "intellij-dev" || fs::copy(fake(), &own).is_ok()
    });
    workspace.wait_for_lines(1);
    fs::write(workspace.path("tooling/crates/intellij-dev/lib.rs"), "new").unwrap();
    events.send(Event::Edited).unwrap();
    // The server leaves, and the successor starts
    workspace.wait_for_lines(REPLACED_LINES);
    events.send(Event::InputEnded).unwrap();
    assert_succeeded(handle);
    assert_eq!(
        workspace.log(),
        ["start --supervised", "exit", "start --successor", "exit"]
    );
}

/// How many times the run is handed on before the latest program.
const HANDOVERS: usize = 5;

#[test]
fn a_run_handed_over_again_and_again_leaves_exactly_one_live_program() {
    let workspace = Workspace::new();
    let own = workspace
        .path("target/release")
        .join(executable("intellij-dev"));
    fs::copy(fake(), &own).unwrap();
    let relay = format!("--relay={HANDOVERS}");
    let options = workspace.options(Mode::Dev, &[&relay]);
    let copy = own.clone();
    let (events, handle) = running(options, move |package| {
        package != "intellij-dev" || fs::copy(fake(), &copy).is_ok()
    });
    workspace.wait_for_lines(1);
    fs::write(workspace.path("tooling/crates/intellij-dev/lib.rs"), "new").unwrap();
    events.send(Event::Edited).unwrap();
    let started = Instant::now();
    loop {
        let handed = workspace
            .log()
            .iter()
            .filter(|line| *line == "handover")
            .count();
        let is_done = handed >= HANDOVERS;
        if is_done {
            break;
        }
        let is_late = started.elapsed() > PATIENCE;
        assert!(!is_late, "log: {:?}", workspace.log());
        thread::sleep(LOG_POLL);
    }
    // The ones that handed over must have gone, leaving the latest
    let live = loop {
        let live = live_programs(workspace.folder.path());
        let is_settled = live == 1;
        let is_late = started.elapsed() > PATIENCE;
        let is_over = is_settled || is_late;
        if is_over {
            break live;
        }
        thread::sleep(LOG_POLL);
    };
    assert_eq!(live, 1, "log: {:?}", workspace.log());
    events.send(Event::InputEnded).unwrap();
    assert_code(handle, ExitCode::from(LEAF_CODE));
}

/// How many running processes were started from a file under `folder`.
fn live_programs(folder: &Path) -> usize {
    let mut system = sysinfo::System::new().unwrap();
    system.refresh_processes(sysinfo::ProcessesToUpdate::All, true);
    system
        .processes()
        .values()
        .filter(|process| process.exe().is_some_and(|exe| exe.starts_with(folder)))
        .count()
}

#[test]
fn a_program_replaced_again_leaves_and_the_first_waits_for_the_latest() {
    let workspace = Workspace::new();
    let own = workspace
        .path("target/release")
        .join(executable("intellij-dev"));
    fs::copy(fake(), &own).unwrap();
    let options = workspace.options(Mode::Dev, &["--relay"]);
    let (events, handle) = running(options, move |package| {
        package != "intellij-dev" || fs::copy(fake(), &own).is_ok()
    });
    workspace.wait_for_lines(1);
    fs::write(workspace.path("tooling/crates/intellij-dev/lib.rs"), "new").unwrap();
    events.send(Event::Edited).unwrap();
    // The server leaves, the successor starts and hands over to the latest, and leaves itself
    workspace.wait_for_lines(REPLACED_LINES + 1);
    thread::sleep(SETTLE);
    assert!(
        !handle.is_finished(),
        "the first process waits for the latest: {:?}",
        workspace.log()
    );
    // Ending the first one's input reaches the latest through the pipe it inherited
    events.send(Event::InputEnded).unwrap();
    assert_code(handle, ExitCode::from(LEAF_CODE));
    let log = workspace.log();
    assert_eq!(log.first().map(String::as_str), Some("start --supervised"));
    assert!(log.contains(&"start --successor".to_owned()), "{log:?}");
    assert!(
        log.contains(&"start --successor leaf".to_owned()),
        "{log:?}"
    );
    assert!(log.contains(&"exit leaf".to_owned()), "{log:?}");
    assert!(
        !log.contains(&"exit".to_owned()) || log.iter().filter(|line| *line == "exit").count() == 1
    );
}
