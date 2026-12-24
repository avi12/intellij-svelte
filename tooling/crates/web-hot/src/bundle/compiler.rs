//! The project's Svelte compiler, in a Node process of its own.

use std::collections::{BTreeMap, HashMap};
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
/// What takes the types out of a rune module.
const STRIP_TYPES: &str = include_str!("../../browser/strip-types.mjs");
const STRIP_TYPES_VARIABLE: &str = "WEB_HOT_STRIP_TYPES";
/// What has Svelte's compiler read the latest `JavaScript`.
const SYNTAX: &str = include_str!("../../browser/svelte-syntax.mjs");
const SYNTAX_VARIABLE: &str = "WEB_HOT_SYNTAX";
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
    /// The file a failure names.
    pub(crate) file: &'a str,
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
    /// The scoped names of a CSS module, by the project's own Vite.
    CssModule,
    /// What a `CommonJS` module exports by name.
    Names,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Answer {
    request_id: u64,
    code: Option<String>,
    css: Option<String>,
    css_names: Option<BTreeMap<String, String>>,
    #[serde(default)]
    is_style_injected: bool,
    #[serde(default)]
    is_declined: bool,
    #[serde(default)]
    names: Vec<String>,
    error: Option<String>,
    /// Where in the file the error is, as `line:column`.
    position: Option<String>,
    #[serde(default)]
    inputs: Vec<ModuleId>,
}

/// What the compiler's process made of a file.
pub(crate) enum Made {
    /// ESM.
    Code(Script),
    /// A stylesheet, for the server to turn into a module.
    Css(Css),
    /// Nothing: the server answers the file itself.
    Declined,
}

/// A script the compiler's process made.
pub(crate) struct Script {
    pub(crate) code: String,
    /// The scoped styles of a component.
    pub(crate) css: Option<String>,
    /// Whether a component's code holds its styles itself, as a custom element's does.
    pub(crate) is_style_injected: bool,
}

/// A stylesheet the compiler's process made.
pub(crate) struct Css {
    pub(crate) text: String,
    /// What each name of a CSS module became, when that is known.
    pub(crate) names: Option<BTreeMap<String, String>>,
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
fn command(node: &str, root: &Path, pages: &Path) -> Command {
    let mut command = Command::new(node);
    command
        .args([
            "--disable-warning=ExperimentalWarning",
            "--input-type=module",
            "--eval",
            SCRIPT,
            "--",
        ])
        .args([root, pages])
        .env(SETTINGS_VARIABLE, SETTINGS)
        .env(SETTINGS_WORKER_VARIABLE, SETTINGS_WORKER)
        .env(STRIP_TYPES_VARIABLE, STRIP_TYPES)
        .env(SYNTAX_VARIABLE, SYNTAX)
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
    /// `pages` is the folder a Vite config of the pages alone may be in.
    pub(crate) fn start(
        node: &str,
        root: &Path,
        pages: &Path,
        transform: Option<&Path>,
    ) -> Result<Self> {
        let failed = |source| Error::Start {
            what: format!("the Svelte compiler with `{node}` (is Node installed?)"),
            source,
        };
        let mut command = command(node, root, pages);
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
        let file = request.file;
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
            (Some(code), css) => Ok(Made::Code(Script {
                code,
                css,
                is_style_injected: answer.is_style_injected,
            })),
            (None, Some(text)) => Ok(Made::Css(Css {
                text,
                names: answer.css_names,
            })),
            (None, None) if answer.is_declined => Ok(Made::Declined),
            (None, None) => {
                let reason = answer.error.unwrap_or_default();
                let position = answer
                    .position
                    .map_or_else(String::new, |place| format!(":{place}"));
                Err(Error::Module(format!("{file}{position}: {reason}")))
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
            file,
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

    /// Compiles a component or a rune module to ESM, or says why not; with it come the other files it
    /// was made from, those read before a failure included.
    pub(crate) fn compile(&self, file: &str, source: &str) -> (Result<Script>, Vec<ModuleId>) {
        let Reply { made, inputs } = self.ask(Request {
            kind: JobKind::Svelte,
            id: file,
            file,
            source,
            jsx_import_source: None,
        });
        let script = made.and_then(|made| match made {
            Made::Code(script) => Ok(script),
            Made::Css(_) | Made::Declined => {
                Err(Error::Module(format!("{file}: the compiler made no code")))
            }
        });
        (script, inputs)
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
