//! What the `web-hot` program says on its terminal.

#[cfg(test)]
mod tests {
    use std::io::{BufRead, BufReader, Read, Write};
    use std::net::{TcpListener, TcpStream};
    use std::process::{Child, ChildStderr, Command, Stdio};
    use std::sync::mpsc::{self, Receiver};
    use std::thread;
    use std::time::Duration;

    /// How often another program may take the port between its choice and the server's own listening.
    const PORT_TRIES: usize = 20;
    const READ_LIMIT: Duration = Duration::from_secs(30);
    const EVENTS: &str = "/@web-hot/events";

    fn lines_of(errors: ChildStderr) -> Receiver<String> {
        let (sender, lines) = mpsc::channel();
        thread::spawn(move || {
            for line in BufReader::new(errors).lines().map_while(Result::ok) {
                let _ = sender.send(line);
            }
        });
        lines
    }

    /// A running server on a folder, which ends with its input.
    struct Program {
        child: Child,
        port: u16,
        errors: Receiver<String>,
    }

    impl Program {
        fn start(folder: &str) -> Self {
            let started = (0..PORT_TRIES).find_map(|_| {
                let socket = TcpListener::bind("127.0.0.1:0").unwrap();
                let port = socket.local_addr().unwrap().port();
                drop(socket);
                let mut child = Command::new(env!("CARGO_BIN_EXE_web-hot"))
                    .args(["--root", folder, "--pages", folder])
                    .args(["--port", &port.to_string()])
                    .stdin(Stdio::piped())
                    .stdout(Stdio::piped())
                    .stderr(Stdio::piped())
                    .spawn()
                    .unwrap();
                let mut origin = String::new();
                BufReader::new(child.stdout.take().unwrap())
                    .read_line(&mut origin)
                    .unwrap();
                if origin.is_empty() {
                    child.wait().unwrap();
                    return None;
                }
                let errors = lines_of(child.stderr.take().unwrap());
                Some(Self {
                    child,
                    port,
                    errors,
                })
            });
            started.unwrap()
        }

        fn get(&self, target: &str) -> BufReader<TcpStream> {
            let mut stream = TcpStream::connect(("127.0.0.1", self.port)).unwrap();
            stream.set_read_timeout(Some(READ_LIMIT)).unwrap();
            let host = format!("Host: 127.0.0.1:{}", self.port);
            write!(
                stream,
                "GET {target} HTTP/1.1\r\n{host}\r\nConnection: close\r\n\r\n"
            )
            .unwrap();
            BufReader::new(stream)
        }

        /// The address of the page's entry, from the greeting of its events.
        fn entry(&self, page: &str) -> String {
            let events = self.get(&format!("{EVENTS}?path={page}"));
            let greeting = events
                .lines()
                .map(Result::unwrap)
                .find_map(|line| line.strip_prefix("data: ").map(str::to_owned))
                .unwrap();
            let greeting: serde_json::Value = serde_json::from_str(&greeting).unwrap();
            greeting["entry"].as_str().unwrap().to_owned()
        }

        /// Ends the server, and gives what it said on its error stream.
        fn said(mut self) -> String {
            drop(self.child.stdin.take());
            self.child.wait().unwrap();
            self.errors.iter().collect::<Vec<_>>().join("\n")
        }
    }

    #[test]
    fn a_module_that_does_not_build_is_said_once() {
        let folder = tempfile::tempdir().unwrap();
        std::fs::write(folder.path().join("package.json"), "{}").unwrap();
        std::fs::write(folder.path().join("main.js"), "const = 1;\n").unwrap();
        let program = Program::start(folder.path().to_str().unwrap());
        let entry = program.entry("/main.js");
        let mut answer = String::new();
        program.get(&entry).read_to_string(&mut answer).unwrap();
        assert!(answer.contains("main.js"), "{answer}");
        let said = program.said();
        assert_eq!(said.matches("main.js").count(), 1, "{said}");
    }

    #[test]
    fn an_edit_that_leaves_a_module_broken_says_it_again() {
        let folder = tempfile::tempdir().unwrap();
        let main = folder.path().join("main.js");
        std::fs::write(folder.path().join("package.json"), "{}").unwrap();
        std::fs::write(&main, "const = 1;\n").unwrap();
        let program = Program::start(folder.path().to_str().unwrap());
        program.entry("/main.js");
        let first = program.errors.recv_timeout(READ_LIMIT).unwrap();
        std::fs::write(&main, "const = 2;\n").unwrap();
        assert_eq!(program.errors.recv_timeout(READ_LIMIT).unwrap(), first);
        program.said();
    }

    #[test]
    fn what_only_the_web_server_refuses_is_said_too() {
        let folder = tempfile::tempdir().unwrap();
        std::fs::write(folder.path().join("package.json"), "{}").unwrap();
        let program = Program::start(folder.path().to_str().unwrap());
        let mut answer = String::new();
        let target = format!("{EVENTS}?path=/gone.js");
        program.get(&target).read_to_string(&mut answer).unwrap();
        let said = program.said();
        assert_eq!(said.matches("web-hot: no such page").count(), 1, "{said}");
    }
}
