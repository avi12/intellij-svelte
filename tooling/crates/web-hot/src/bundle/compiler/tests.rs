use std::io::Write;
use std::thread;
use std::time::{Duration, Instant};

use crate::bundle::compiler::command;

const HUNG: &str = "export default { preprocess: { markup: () => new Promise(() => {}) } };";
const STARTING: Duration = Duration::from_secs(3);
const ENDING: Duration = Duration::from_secs(15);
const POLL: Duration = Duration::from_millis(50);

#[test]
fn a_compiler_whose_server_is_gone_ends_even_in_the_middle_of_a_job() {
    let folder = tempfile::tempdir().unwrap();
    let write = |path: &str, content: &str| {
        let file = folder.path().join(path);
        std::fs::create_dir_all(file.parent().unwrap()).unwrap();
        std::fs::write(file, content).unwrap();
    };
    write("package.json", r#"{"type":"module"}"#);
    write(
        "node_modules/svelte/package.json",
        r#"{"type":"module","exports":{"./compiler":"./compiler.js"}}"#,
    );
    write(
        "node_modules/svelte/compiler.js",
        "export const preprocess = (source, { markup }) => markup({ content: source });",
    );
    write("svelte.config.js", HUNG);
    let mut child = command("node", folder.path(), folder.path())
        .spawn()
        .unwrap();
    let mut input = child.stdin.take().unwrap();
    input
        .write_all(b"{\"requestId\":1,\"id\":\"C:/a.svelte\",\"source\":\"\"}\n")
        .unwrap();
    thread::sleep(STARTING);
    // The server's end of the pipe closes however the server ends
    drop(input);
    let closed = Instant::now();
    while child.try_wait().unwrap().is_none() {
        let is_overdue = closed.elapsed() > ENDING;
        if is_overdue {
            child.kill().unwrap();
            panic!("the compiler outlived its server");
        }
        thread::sleep(POLL);
    }
}
