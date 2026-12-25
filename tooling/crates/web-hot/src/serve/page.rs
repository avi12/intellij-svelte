//! One page: a core of its own, whose entry is the page's module, and the browsers that show it.

use std::collections::{HashMap, HashSet};
use std::io::{BufReader, Read, Write};
use std::path::Path;
use std::sync::mpsc::{self, Receiver, Sender};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Duration;

use hot_core::Config;

use crate::bundle::compiler::Compiled;
use crate::error::{Error, Result};
use crate::urls::{module_behind, module_url, split, typed};
use crate::wire::{Boundary, Built, FromCore, PageBoundary, PageReport, ToCore, ToPage};

/// How long the core has for one module, its compile included.
const FETCH_TIMEOUT: Duration = Duration::from_secs(90);

/// The core's input: lines sent through a channel.
struct ChannelReader {
    lines: Receiver<Vec<u8>>,
    left: Vec<u8>,
}

impl Read for ChannelReader {
    fn read(&mut self, buffer: &mut [u8]) -> std::io::Result<usize> {
        if self.left.is_empty() {
            // A closed channel is the end of the input
            self.left = self.lines.recv().unwrap_or_default();
        }
        let read = (&*self.left).read(buffer)?;
        self.left.drain(..read);
        Ok(read)
    }
}

/// The core's output: each flushed line goes on through a channel.
struct ChannelWriter {
    lines: Sender<Vec<u8>>,
    line: Vec<u8>,
}

impl Write for ChannelWriter {
    fn write(&mut self, buffer: &[u8]) -> std::io::Result<usize> {
        self.line.extend_from_slice(buffer);
        Ok(buffer.len())
    }

    fn flush(&mut self) -> std::io::Result<()> {
        self.lines
            .send(std::mem::take(&mut self.line))
            .map_err(|_| std::io::ErrorKind::BrokenPipe.into())
    }
}

type Fetched = std::result::Result<String, String>;

#[derive(Default)]
struct State {
    fetches: HashMap<u64, Sender<Fetched>>,
    last_fetch: u64,
    versions: HashMap<String, u64>,
    /// The modules that mount the page.
    mounting: HashSet<String>,
    /// The ids the server has named in a URL: the only modules a browser may ask for.
    known: HashSet<String>,
    browsers: Vec<Sender<String>>,
    /// A command no browser has answered yet.
    is_awaiting: bool,
    /// A browser could not run the page, and none has run a command since.
    is_behind: bool,
}

/// Compiles what the core cannot.
pub(crate) type Compile = dyn Fn(&str, &str) -> Compiled + Send + Sync;

/// A served page.
pub(crate) struct Page {
    pub(crate) index: usize,
    pub(crate) entry: String,
    /// New with every server, so a browser never mistakes a new module for the one it holds.
    instance: String,
    to_core: Sender<Vec<u8>>,
    state: Mutex<State>,
}

impl Page {
    /// Starts a core for the page, and reads what it says.
    pub(crate) fn start(
        index: usize,
        instance: String,
        config: Config,
        compile: Arc<Compile>,
    ) -> Arc<Self> {
        let (to_core, core_input) = mpsc::channel();
        let (core_output, from_core) = mpsc::channel();
        let entry = config.entry.to_string();
        let mut state = State::default();
        state.known.insert(entry.clone());
        let page = Arc::new(Self {
            index,
            entry,
            instance,
            to_core,
            state: Mutex::new(state),
        });
        thread::spawn(move || {
            let input = BufReader::new(ChannelReader {
                lines: core_input,
                left: Vec::new(),
            });
            let output = ChannelWriter {
                lines: core_output,
                line: Vec::new(),
            };
            if let Err(error) =
                hot_core::serve_telling(config, hot_core::ProblemSource::WebHot, input, output)
            {
                eprintln!("web-hot: {error}");
            }
        });
        let reader = Arc::clone(&page);
        thread::spawn(move || {
            for line in from_core {
                match serde_json::from_slice::<FromCore>(&line) {
                    Ok(message) => reader.receive(message, &compile),
                    Err(error) => eprintln!("web-hot: unreadable core message: {error}"),
                }
            }
        });
        page
    }

    fn state(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn tell_core(&self, message: &ToCore<'_>) {
        match serde_json::to_vec(message) {
            Ok(mut line) => {
                line.push(b'\n');
                // A core that ended has said why
                let _ = self.to_core.send(line);
            }
            Err(error) => eprintln!("web-hot: {error}"),
        }
    }

    fn receive(self: &Arc<Self>, message: FromCore, compile: &Arc<Compile>) {
        match message {
            // Pages run the entry when they load; the core need not wait for one
            FromCore::Start {} => self.tell_core(&ToCore::Applied {
                is_ok: true,
                message: None,
            }),
            FromCore::Module { request_id, code } => self.fetched(request_id, Ok(code)),
            FromCore::Failed {
                request_id,
                message,
            } => self.fetched(request_id, Err(message)),
            FromCore::Compile {
                request_id,
                id,
                source,
            } => {
                let page = Arc::clone(self);
                let compile = Arc::clone(compile);
                thread::spawn(move || {
                    let Compiled {
                        code,
                        inputs,
                        is_self_accepting,
                    } = compile(&id, &source);
                    match code {
                        Ok(code) => {
                            page.tell_core(&ToCore::Compiled {
                                request_id,
                                code: &code,
                                inputs: &inputs,
                            });
                            // After the module: new code forgets what the old one accepted
                            if is_self_accepting {
                                page.tell_core(&ToCore::Accepts {
                                    id: &id,
                                    dependency: None,
                                });
                            }
                        }
                        Err(error) => page.tell_core(&ToCore::CompileFailed {
                            request_id,
                            message: &error.to_string(),
                            inputs: &inputs,
                        }),
                    }
                });
            }
            FromCore::Update {
                boundaries,
                invalidated,
                modules,
            } => {
                if self.is_held_back(&invalidated, &modules) {
                    return;
                }
                self.bump(&invalidated);
                let mut boundaries = boundaries;
                // What mounts the page runs last: it shows itself as it runs, which must not
                // happen when another boundary of the same update fails
                boundaries.sort_by_key(|boundary| self.is_mounting(&boundary.id));
                let boundaries = boundaries
                    .into_iter()
                    .flat_map(|boundary| self.page_boundaries(boundary))
                    .collect();
                self.command(&ToPage::Update {
                    boundaries,
                    invalidated: self.all_forms(&invalidated),
                });
            }
            FromCore::Restart {
                invalidated,
                modules,
            } => {
                if self.is_held_back(&invalidated, &modules) {
                    return;
                }
                self.bump(&invalidated);
                let entry = self.url(&self.entry);
                self.command(&ToPage::Restart {
                    invalidated: self.all_forms(&invalidated),
                    entry,
                });
            }
        }
    }

    /// The forms in which the page has a module of the core: as it is, and by the `type` of an import. A
    /// module it never asked for stands for itself.
    fn forms(&self, id: &str) -> Vec<String> {
        let state = self.state();
        let is_form = |known: &&String| typed(known).is_some_and(|(module, _)| module == id);
        let mut forms: Vec<String> = state.known.iter().filter(is_form).cloned().collect();
        let is_plain = forms.is_empty() || state.known.contains(id);
        if is_plain {
            forms.push(id.to_owned());
        }
        forms
    }

    fn all_forms(&self, ids: &[String]) -> Vec<String> {
        ids.iter().flat_map(|id| self.forms(id)).collect()
    }

    /// A boundary of the core as the page has it: a module that takes its own updates does so in
    /// each of its forms.
    fn page_boundaries(&self, boundary: Boundary) -> Vec<PageBoundary> {
        let Boundary { id, accepted_by } = boundary;
        let is_taken_by_another = id != accepted_by;
        if is_taken_by_another {
            let url = self.url(&id);
            return vec![PageBoundary {
                id,
                accepted_by,
                url,
            }];
        }
        let forms = self.forms(&id).into_iter();
        forms
            .map(|form| PageBoundary {
                url: self.url(&form),
                accepted_by: form.clone(),
                id: form,
            })
            .collect()
    }

    /// Whether a command cannot run, so no browser is told: a module of it that is still a file
    /// did not build. The pages keep what runs, and the next change sends it again.
    fn is_held_back(&self, invalidated: &[String], built: &[Built]) -> bool {
        let broken = invalidated.iter().find(|id| {
            let is_built = built.iter().any(|module| module.id == **id);
            !is_built && Path::new(split(id).0).is_file()
        });
        let Some(id) = broken else {
            return false;
        };
        let message = format!("{id} did not build");
        self.state().is_awaiting = true;
        self.applied(false, Some(&message));
        true
    }

    fn fetched(&self, request: u64, module: Fetched) {
        let waiting = self.state().fetches.remove(&request);
        if let Some(sender) = waiting {
            // The request may have timed out
            let _ = sender.send(module);
        }
    }

    /// The code the core has for a module.
    pub(crate) fn fetch(&self, id: &str) -> Result<String> {
        let (sender, module) = mpsc::channel();
        let request_id = {
            let mut state = self.state();
            state.last_fetch += 1;
            let request = state.last_fetch;
            state.fetches.insert(request, sender);
            request
        };
        self.tell_core(&ToCore::Fetch { request_id, id });
        module
            .recv_timeout(FETCH_TIMEOUT)
            .map_err(|_| Error::Module(format!("{id}: the core did not answer")))?
            .map_err(Error::Refused)
    }

    fn bump(&self, ids: &[String]) {
        let mut state = self.state();
        for id in ids {
            *state.versions.entry(id.clone()).or_default() += 1;
        }
    }

    /// Notes that a module mounts the page.
    pub(crate) fn mounts(&self, id: &str) {
        self.state().mounting.insert(id.to_owned());
    }

    fn is_mounting(&self, id: &str) -> bool {
        self.state().mounting.contains(id)
    }

    /// The URL of a module as it is now, which the browser may from now on ask for.
    pub(crate) fn url(&self, id: &str) -> String {
        let mut state = self.state();
        state.known.insert(id.to_owned());
        let version = state.versions.get(&module_behind(id));
        let version = version.copied().unwrap_or_default();
        module_url(self.index, id, &format!("{}-{version}", self.instance))
    }

    pub(crate) fn is_known(&self, id: &str) -> bool {
        self.state().known.contains(id)
    }

    /// Sends a command to every open browser; with none, it is applied as it is.
    fn command(&self, message: &ToPage) {
        let Ok(event) = serde_json::to_string(message) else {
            return;
        };
        let is_unwatched = {
            let mut state = self.state();
            state
                .browsers
                .retain(|browser| browser.send(event.clone()).is_ok());
            state.is_awaiting = true;
            state.browsers.is_empty()
        };
        if is_unwatched {
            self.applied(true, None);
        }
    }

    /// Tells every open browser what needs no answer.
    pub(crate) fn notify(&self, message: &ToPage) {
        let Ok(event) = serde_json::to_string(message) else {
            return;
        };
        self.state()
            .browsers
            .retain(|browser| browser.send(event.clone()).is_ok());
    }

    /// Passes on the first answer to a command; the core waits for exactly one.
    fn applied(&self, is_ok: bool, message: Option<&str>) {
        let (was_awaiting, is_still_behind) = {
            let mut state = self.state();
            let was_awaiting = std::mem::replace(&mut state.is_awaiting, false);
            state.is_behind &= !(was_awaiting && is_ok);
            (was_awaiting, state.is_behind)
        };
        if !was_awaiting {
            return;
        }
        self.tell_core(&ToCore::Applied { is_ok, message });
        // A page that is behind is caught up only by running it whole, so the next change must
        // do that too, not just swap what it touched
        if is_still_behind {
            self.tell_core(&ToCore::Broken);
        }
    }

    /// A new browser of the page: its events, beginning with the greeting.
    pub(crate) fn connect(&self) -> Result<Receiver<String>> {
        let (sender, events) = mpsc::channel();
        let hello = ToPage::Hello {
            instance: self.instance.clone(),
            page: self.index,
            entry: self.url(&self.entry),
        };
        let hello = serde_json::to_string(&hello)?;
        sender
            .send(hello)
            .map_err(|_| Error::Stopped("the event channel"))?;
        self.state().browsers.push(sender);
        Ok(events)
    }

    pub(crate) fn report(&self, report: &PageReport) {
        match report {
            // The core knows a typed import by the module behind it, of whose updates it was told when that was made
            PageReport::Accepts { id, .. } if typed(id).is_some() => {}
            PageReport::Accepts { id, dependency } => {
                let dependency = dependency.as_deref().map(module_behind);
                self.tell_core(&ToCore::Accepts {
                    id,
                    dependency: dependency.as_deref(),
                });
            }
            PageReport::Applied { is_ok, message } => self.applied(*is_ok, message.as_deref()),
            PageReport::Invalidate { id } => self.tell_core(&ToCore::Invalidate {
                id: &module_behind(id),
            }),
            PageReport::Broken => {
                self.state().is_behind = true;
                self.tell_core(&ToCore::Broken);
            }
        }
    }
}
