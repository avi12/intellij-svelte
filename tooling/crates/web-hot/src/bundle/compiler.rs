//! The project's Svelte compiler, in a Node process of its own.

use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::path::Path;
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::mpsc::{self, Sender};
use std::sync::{Arc, Mutex, PoisonError};
use std::thread;
use std::time::Duration;

use hot_core::ModuleId;
use serde::{Deserialize, Serialize};

use crate::error::{Error, Result};

const SCRIPT: &str = include_str!("../../browser/compiler.mjs");
const SETTINGS: &str = include_str!("../../browser/svelte-settings.mjs");
/// Where the script finds [`SETTINGS`].
const SETTINGS_VARIABLE: &str = "WEB_HOT_SETTINGS";
/// The script of the thread [`SETTINGS`] starts.
const SETTINGS_WORKER: &str = include_str!("../../browser/settings-worker.mjs");
const SETTINGS_WORKER_VARIABLE: &str = "WEB_HOT_SETTINGS_WORKER";
/// Where the script finds the file of the project's transform.
const TRANSFORM_VARIABLE: &str = "WEB_HOT_TRANSFORM";
const TIMEOUT: Duration = Duration::from_secs(60);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Job<'a> {
    request_id: u64,
    id: &'a str,
    source: &'a str,
    kind: JobKind,
    jsx_import_source: Option<&'a str>,
}

/// What is asked of the compiler about one file.
#[derive(Clone, Copy)]
pub(crate) struct Request<'a> {
    pub(crate) kind: JobKind,
    pub(crate) id: &'a str,
    pub(crate) source: &'a str,
    /// The package whose JSX runtime a document is compiled for.
    pub(crate) jsx_import_source: Option<&'a str>,
}

/// What is asked about a file.
#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum JobKind {
    /// A component or a rune module.
    Svelte,
    /// Any other file: the project's transform, Sass or MDX.
    Transform,
    /// What a `CommonJS` module exports by name.
    Names,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Answer {
    request_id: u64,
    code: Option<String>,
    css: Option<String>,
    #[serde(default)]
    is_declined: bool,
    #[serde(default)]
    names: Vec<String>,
    error: Option<String>,
    #[serde(default)]
    inputs: Vec<ModuleId>,
}

/// What the compiler's process made of a file.
pub(crate) enum Made {
    /// ESM.
    Code(String),
    /// A stylesheet, for the server to turn into a module.
    Css(String),
    /// Nothing: the server answers the file itself.
    Declined,
}

/// An answer of the compiler's process.
pub(crate) struct Reply {
    /// What was made, or why there is nothing.
    pub(crate) made: Result<Made>,
    /// The other files it was made from, those read before a failure included.
    pub(crate) inputs: Vec<ModuleId>,
}

/// What became of a file.
pub(crate) struct Compiled {
    /// ESM, or why there is none.
    pub(crate) code: Result<String>,
    /// The other files it was made from, those read before a failure included.
    pub(crate) inputs: Vec<ModuleId>,
    /// Whether the module is one the server writes that takes its own updates: it knows so
    /// without a browser saying it.
    pub(crate) is_self_accepting: bool,
}

impl From<Result<String>> for Compiled {
    /// A file made from nothing else.
    fn from(code: Result<String>) -> Self {
        Self {
            code,
            inputs: Vec::new(),
            is_self_accepting: false,
        }
    }
}

type Waiting = Arc<Mutex<HashMap<u64, Sender<Answer>>>>;

#[derive(Debug)]
struct Pipe {
    input: ChildStdin,
    last: u64,
}

/// The Node process that runs the compiler's script.
fn command(node: &str, root: &Path) -> Command {
    let mut command = Command::new(node);
    command
        .args([
            "--disable-warning=ExperimentalWarning",
            "--input-type=module",
            "--eval",
            SCRIPT,
            "--",
        ])
        .arg(root)
        .env(SETTINGS_VARIABLE, SETTINGS)
        .env(SETTINGS_WORKER_VARIABLE, SETTINGS_WORKER)
        .current_dir(root)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped());
    command
}

/// A running compiler. It ends with the server: its input closes, however the server ends.
#[derive(Debug)]
pub(crate) struct Compiler {
    pipe: Mutex<Pipe>,
    waiting: Waiting,
    child: Child,
}

impl Drop for Compiler {
    fn drop(&mut self) {
        // One that already ended cannot be ended again
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

impl Compiler {
    pub(crate) fn start(node: &str, root: &Path, transform: Option<&Path>) -> Result<Self> {
        let failed = |source| Error::Start {
            what: format!("the Svelte compiler with `{node}` (is Node installed?)"),
            source,
        };
        let mut command = command(node, root);
        if let Some(transform) = transform {
            command.env(TRANSFORM_VARIABLE, transform);
        }
        let mut child = command.spawn().map_err(failed)?;
        let (Some(input), Some(output)) = (child.stdin.take(), child.stdout.take()) else {
            return Err(Error::Stopped("the Svelte compiler's pipes"));
        };
        let waiting = Waiting::default();
        let answers = Arc::clone(&waiting);
        thread::spawn(move || {
            for line in BufReader::new(output).lines() {
                let Ok(line) = line else { break };
                let Ok(answer) = serde_json::from_str::<Answer>(&line) else {
                    eprintln!("web-hot: the compiler wrote: {line}");
                    continue;
                };
                let mut answers = answers.lock().unwrap_or_else(PoisonError::into_inner);
                if let Some(sender) = answers.remove(&answer.request_id) {
                    // Whoever asked may have given up
                    let _ = sender.send(answer);
                }
            }
            // Dropping the senders fails everyone who waits
            answers
                .lock()
                .unwrap_or_else(PoisonError::into_inner)
                .clear();
        });
        Ok(Self {
            pipe: Mutex::new(Pipe { input, last: 0 }),
            waiting,
            child,
        })
    }

    /// Asks what a file is made into.
    pub(crate) fn ask(&self, request: Request<'_>) -> Reply {
        let id = request.id;
        let answer = match self.send(request) {
            Ok(answer) => answer,
            Err(error) => {
                return Reply {
                    made: Err(error),
                    inputs: Vec::new(),
                }
            }
        };
        let made = match (answer.code, answer.css) {
            (Some(code), _) => Ok(Made::Code(code)),
            (None, Some(css)) => Ok(Made::Css(css)),
            (None, None) if answer.is_declined => Ok(Made::Declined),
            (None, None) => {
                let reason = answer.error.unwrap_or_default();
                Err(Error::Module(format!("{id}: {reason}")))
            }
        };
        Reply {
            made,
            inputs: answer.inputs,
        }
    }

    /// What a `CommonJS` file exports by name; none when it cannot be told.
    pub(crate) fn names(&self, file: &str) -> Vec<String> {
        let request = Request {
            kind: JobKind::Names,
            id: file,
            source: "",
            jsx_import_source: None,
        };
        match self.send(request) {
            Ok(answer) => {
                if let Some(reason) = answer.error {
                    eprintln!("web-hot: the names of {file} are unknown: {reason}");
                }
                answer.names
            }
            Err(error) => {
                eprintln!("web-hot: {error}");
                Vec::new()
            }
        }
    }

    /// Compiles a component or a rune module to ESM, or says why not.
    pub(crate) fn compile(&self, id: &str, source: &str) -> Compiled {
        let Reply { made, inputs } = self.ask(Request {
            kind: JobKind::Svelte,
            id,
            source,
            jsx_import_source: None,
        });
        let code = made.and_then(|made| match made {
            Made::Code(code) => Ok(code),
            Made::Css(_) | Made::Declined => {
                Err(Error::Module(format!("{id}: the compiler made no code")))
            }
        });
        Compiled {
            inputs,
            ..code.into()
        }
    }

    fn send(&self, asked: Request<'_>) -> Result<Answer> {
        let (sender, answer) = mpsc::channel();
        {
            let mut pipe = self.pipe.lock().unwrap_or_else(PoisonError::into_inner);
            pipe.last += 1;
            let request_id = pipe.last;
            self.waiting
                .lock()
                .unwrap_or_else(PoisonError::into_inner)
                .insert(request_id, sender);
            let mut line = serde_json::to_vec(&Job {
                request_id,
                id: asked.id,
                source: asked.source,
                kind: asked.kind,
                jsx_import_source: asked.jsx_import_source,
            })?;
            line.push(b'\n');
            pipe.input
                .write_all(&line)
                .map_err(|_| Error::Stopped("the Svelte compiler"))?;
        }
        answer
            .recv_timeout(TIMEOUT)
            .map_err(|_| Error::Stopped("the Svelte compiler"))
    }
}

#[cfg(test)]
mod tests;
