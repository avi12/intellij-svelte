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
const TIMEOUT: Duration = Duration::from_secs(60);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Job<'a> {
    request_id: u64,
    id: &'a str,
    source: &'a str,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Answer {
    request_id: u64,
    code: Option<String>,
    error: Option<String>,
    #[serde(default)]
    inputs: Vec<ModuleId>,
}

/// What became of a file.
pub(crate) struct Compiled {
    /// ESM, or why there is none.
    pub(crate) code: Result<String>,
    /// The other files it was made from, those read before a failure included.
    pub(crate) inputs: Vec<ModuleId>,
}

impl From<Result<String>> for Compiled {
    /// A file made from nothing else.
    fn from(code: Result<String>) -> Self {
        Self {
            code,
            inputs: Vec::new(),
        }
    }
}

type Waiting = Arc<Mutex<HashMap<u64, Sender<Answer>>>>;

struct Pipe {
    input: ChildStdin,
    last: u64,
}

/// A running compiler.
pub(crate) struct Compiler {
    pipe: Mutex<Pipe>,
    waiting: Waiting,
    // Ends with the server: its input closes
    _child: Child,
}

impl Compiler {
    pub(crate) fn start(node: &str, root: &Path) -> Result<Self> {
        let failed = |source| Error::Start {
            what: format!("the Svelte compiler with `{node}` (is Node installed?)"),
            source,
        };
        let mut child = Command::new(node)
            .args([
                "--disable-warning=ExperimentalWarning",
                "--input-type=module",
                "--eval",
                SCRIPT,
                "--",
            ])
            .arg(root)
            .env(SETTINGS_VARIABLE, SETTINGS)
            .current_dir(root)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .map_err(failed)?;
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
            _child: child,
        })
    }

    /// Compiles a component or a rune module to ESM, or says why not.
    pub(crate) fn compile(&self, id: &str, source: &str) -> Compiled {
        match self.ask(id, source) {
            Ok(answer) => {
                let inputs = answer.inputs;
                let code = answer.code.ok_or_else(|| {
                    let reason = answer.error.unwrap_or_default();
                    Error::Module(format!("{id}: {reason}"))
                });
                Compiled { code, inputs }
            }
            Err(error) => Err(error).into(),
        }
    }

    fn ask(&self, id: &str, source: &str) -> Result<Answer> {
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
                id,
                source,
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
