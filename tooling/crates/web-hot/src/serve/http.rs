//! HTTP: the pages' files and modules, their event streams and their reports.

use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::mpsc::RecvTimeoutError;
use std::sync::Arc;
use std::thread;
use std::time::Duration;

use tiny_http::{Header, Method, Request, Response, Server};

use crate::app::{App, COMPONENTS_PATH, MOUNTS_PATH};
use crate::error::{Error, Result};
use crate::serve::assets::css_module::CSS_MODULE_PATH;
use crate::serve::auth::{Grant, Presented, HEADER};
use crate::urls::{decode, module_of, split, DEPENDENCIES, FILES, MODULES};
use crate::wire::PageMessage;

mod content;
mod pool;

use content::{bootstrap, content_type, CSS, JAVASCRIPT, JSON};
use pool::{Pool, Streams};

const CLIENT: &str = include_str!("../../browser/client.js");
const MOUNTS: &str = include_str!("../../browser/mounts.js");
const STYLES: &str = include_str!("../../browser/styles.js");
const HELD_MESSAGES: &str = include_str!("../../browser/held-messages.js");
const CSS_MODULE: &str = include_str!("../../browser/css-module.js");
const COMPONENTS: &str = include_str!("../../browser/components.js");
const CLIENT_PATH: &str = "/@web-hot/client.js";
const STYLES_PATH: &str = "/@web-hot/styles.js";
const HELD_MESSAGES_PATH: &str = "/@web-hot/held-messages.js";
const EVENTS_PATH: &str = "/@web-hot/events";
const MESSAGE_PATH: &str = "/@web-hot/message";
/// The scripts of this server a page loads.
const SCRIPTS: [(&str, &str); 6] = [
    (CLIENT_PATH, CLIENT),
    (STYLES_PATH, STYLES),
    (HELD_MESSAGES_PATH, HELD_MESSAGES),
    (MOUNTS_PATH, MOUNTS),
    (COMPONENTS_PATH, COMPONENTS),
    (CSS_MODULE_PATH, CSS_MODULE),
];
/// Writing is what finds a browser that left.
const KEEP_ALIVE: Duration = Duration::from_secs(5);
const UNAVAILABLE: u16 = 503;
const MESSAGE_LIMIT: u64 = 64 * 1024;
/// The web views of VS Code, besides pages this server or another local one serves.
const ORIGINS: [&str; 3] = [
    "vscode-webview://",
    "http://localhost:",
    "http://127.0.0.1:",
];
const UNAUTHORIZED: u16 = 401;
const NOT_FOUND: u16 = 404;
const FORBIDDEN: u16 = 403;
const FAILED: u16 = 500;
const SUCCESS: u16 = 200;
const NO_CONTENT: u16 = 204;

/// What a request says it is for, when the browser reads the answer by itself: a module with a `type`
/// that only the running code named, so the import still has it.
const DESTINATION: &str = "Sec-Fetch-Dest";
const NATIVE_KINDS: [(&str, &str); 2] = [("json", JSON), ("style", CSS)];

/// What is asked of the server.
struct Asked<'a> {
    path: &'a str,
    query: &'a str,
    /// The kind of content the browser makes a module of itself.
    native: Option<&'static str>,
}

/// What a request is answered with.
struct Reply {
    status: u16,
    kind: &'static str,
    body: Vec<u8>,
}

impl Reply {
    fn new(kind: &'static str, body: impl Into<Vec<u8>>) -> Self {
        Self {
            status: SUCCESS,
            kind,
            body: body.into(),
        }
    }

    fn status(status: u16, message: impl Into<Vec<u8>>) -> Self {
        Self {
            status,
            kind: "text/plain; charset=utf-8",
            body: message.into(),
        }
    }
}

/// The addresses to listen on: the loopback ones, or the one `--remote` names.
fn addresses(app: &App) -> Vec<String> {
    let port = app.args.port;
    match &app.args.remote {
        Some(remote) => vec![format!("{}:{port}", remote.bind)],
        None => vec![format!("127.0.0.1:{port}"), format!("[::1]:{port}")],
    }
}

/// Listens on the loopback addresses, or with `--remote` on the one it names; requests are
/// answered on a fixed set of threads, and each event stream (a browser holds it open) on one of
/// its own, as many as `MAX_STREAMS` at once.
pub(crate) fn listen(app: &Arc<App>) -> Result<()> {
    let pool = {
        let app = Arc::clone(app);
        Arc::new(Pool::new(pool::workers(), move |request| {
            answer(&app, request);
        }))
    };
    let streams = Streams::default();
    for address in addresses(app) {
        let server = Server::http(&address).map_err(|reason| Error::Listen {
            address,
            reason: reason.to_string(),
        })?;
        let app = Arc::clone(app);
        let pool = Arc::clone(&pool);
        let streams = streams.clone();
        thread::spawn(move || {
            for request in server.incoming_requests() {
                dispatch(&app, &pool, &streams, request);
            }
        });
    }
    Ok(())
}

/// Hands a request to the pool, or an event stream to a thread of its own while there is room.
fn dispatch(app: &Arc<App>, pool: &Pool<Request>, streams: &Streams, request: Request) {
    let is_events = request.url().split('?').next() == Some(EVENTS_PATH);
    if !is_events {
        pool.submit(request);
        return;
    }
    let Some(place) = streams.take() else {
        let _ = request.respond(Response::empty(UNAVAILABLE));
        return;
    };
    let app = Arc::clone(app);
    thread::spawn(move || {
        answer(&app, request);
        drop(place);
    });
}

fn header_of<'a>(request: &'a Request, name: &'static str) -> Option<&'a str> {
    request
        .headers()
        .iter()
        .find(|header| header.field.equiv(name))
        .map(|header| header.value.as_str())
}

/// Another site's page must not read the sources: only local names reach the server (DNS
/// rebinding), and only local origins and web views read it. A remote server answers to any name,
/// as its token is what guards it, and to pages of its own origin.
fn allowed_origin(app: &App, request: &Request) -> std::result::Result<Option<String>, ()> {
    let port = app.args.port;
    let hosts = ["localhost", "127.0.0.1", "[::1]"].map(|host| format!("{host}:{port}"));
    let host = header_of(request, "Host").ok_or(())?;
    let is_remote = app.args.remote.is_some();
    let is_allowed_host = is_remote || hosts.iter().any(|allowed| allowed == host);
    if !is_allowed_host {
        return Err(());
    }
    let Some(origin) = header_of(request, "Origin") else {
        return Ok(None);
    };
    let is_own = is_remote && origin.strip_prefix("http://") == Some(host);
    let is_allowed = is_own || ORIGINS.iter().any(|start| origin.starts_with(start));
    is_allowed.then(|| Some(origin.to_owned())).ok_or(())
}

/// What a page may send: the last two are its `EventSource`'s own, which the service worker of a VS Code 1.105 web view
/// asks leave for before it passes the request on.
const ALLOWED_HEADERS: &str = "Content-Type, Cache-Control, Last-Event-ID";

fn headers(kind: &str, origin: Option<&str>, extra: &[(&str, &str)]) -> Vec<Header> {
    let mut pairs = vec![("Content-Type", kind), ("Cache-Control", "no-store")];
    pairs.extend_from_slice(extra);
    if let Some(origin) = origin {
        pairs.push(("Access-Control-Allow-Origin", origin));
        pairs.push(("Access-Control-Allow-Headers", ALLOWED_HEADERS));
    }
    pairs
        .into_iter()
        .filter_map(|(name, value)| Header::from_bytes(name, value).ok())
        .collect()
}

/// Whether a remote server's request carries its token: `Err` is the answer to give, `Ok` holds
/// the cookie to set, if any. A server on the loopback asks for nothing.
fn authorize(app: &App, request: &Request, query: &str) -> std::result::Result<Option<String>, ()> {
    let Some(remote) = &app.args.remote else {
        return Ok(None);
    };
    let presented = Presented {
        authorization: header_of(request, "Authorization"),
        header: header_of(request, HEADER),
        cookie: header_of(request, "Cookie"),
        query,
    };
    match remote.access.check(&presented) {
        Some(Grant::SetCookie) => Ok(Some(remote.access.cookie())),
        Some(Grant::Kept) => Ok(None),
        None => Err(()),
    }
}

fn answer(app: &App, mut request: Request) {
    let Ok(origin) = allowed_origin(app, &request) else {
        let _ = request.respond(Response::empty(FORBIDDEN));
        return;
    };
    let url = request.url().to_owned();
    let (path, query) = url.split_once('?').unwrap_or((&url, ""));
    // Before anything is read, streamed or run: this is the one gate of every endpoint
    let Ok(cookie) = authorize(app, &request, query) else {
        let mut denied =
            Response::from_string("a token is required").with_status_code(UNAUTHORIZED);
        for header in headers(
            "text/plain; charset=utf-8",
            None,
            &[("WWW-Authenticate", "Bearer")],
        ) {
            denied.add_header(header);
        }
        let _ = request.respond(denied);
        return;
    };
    // A browser that only asks whether it may is told so, and opens no stream
    let is_events = path == EVENTS_PATH && *request.method() != Method::Options;
    if is_events {
        let cookie = cookie.as_deref();
        stream(app, request, (query, origin.as_deref(), cookie));
        return;
    }
    let reply = match request.method() {
        Method::Options => Reply::status(NO_CONTENT, ""),
        Method::Post if path == MESSAGE_PATH => receive(app, &mut request),
        _ => {
            let destination = header_of(&request, DESTINATION);
            let native = NATIVE_KINDS
                .iter()
                .find(|(kind, _)| destination == Some(*kind))
                .map(|(_, content)| *content);
            let asked = Asked {
                path,
                query,
                native,
            };
            get(app, &asked)
        }
    };
    let mut response = Response::from_data(reply.body).with_status_code(reply.status);
    let cookies = cookie.as_deref().map(|value| ("Set-Cookie", value));
    for header in headers(reply.kind, origin.as_deref(), cookies.as_slice()) {
        response.add_header(header);
    }
    // A browser that left needs no answer
    let _ = request.respond(response);
}

fn receive(app: &App, request: &mut Request) -> Reply {
    let mut body = String::new();
    let read = request
        .as_reader()
        .take(MESSAGE_LIMIT)
        .read_to_string(&mut body);
    let message = read
        .ok()
        .and_then(|_| serde_json::from_str::<PageMessage>(&body).ok());
    let Some((page, message)) = message.and_then(|found| Some((app.page(found.page)?, found)))
    else {
        return Reply::status(NOT_FOUND, "no such page or message");
    };
    page.report(&message.report);
    Reply::status(NO_CONTENT, "")
}

/// The events of the page whose entry the query names, until the browser leaves.
fn stream(
    app: &App,
    request: Request,
    (query, origin, cookie): (&str, Option<&str>, Option<&str>),
) {
    let entry = query
        .split('&')
        .find_map(|part| part.strip_prefix("path="))
        .and_then(decode)
        .and_then(|path| page_file(app, &path));
    let events = entry
        .ok_or_else(|| Error::Module("no such page".to_owned()))
        .and_then(|file| app.open(&file))
        .and_then(|page| page.connect());
    let events = match events {
        Ok(events) => events,
        Err(error) => {
            eprintln!("web-hot: {error}");
            let _ = request.respond(Response::empty(NOT_FOUND));
            return;
        }
    };
    let mut head = "HTTP/1.1 200 OK\r\nConnection: close\r\n".to_owned();
    let cookies = cookie.map(|value| ("Set-Cookie", value));
    for header in headers("text/event-stream", origin, cookies.as_slice()) {
        head.extend([header.to_string().as_str(), "\r\n"]);
    }
    head.push_str("\r\n");
    let mut output = request.into_writer();
    let mut write = move |text: &str| {
        output
            .write_all(text.as_bytes())
            .and_then(|()| output.flush())
    };
    if write(&head).is_err() {
        return;
    }
    loop {
        let text = match events.recv_timeout(KEEP_ALIVE) {
            Ok(event) => format!("data: {event}\n\n"),
            Err(RecvTimeoutError::Timeout) => ":\n\n".to_owned(),
            Err(RecvTimeoutError::Disconnected) => return,
        };
        if write(&text).is_err() {
            return;
        }
    }
}

/// The file under the pages folder a URL path names, never one outside it.
fn page_file(app: &App, path: &str) -> Option<PathBuf> {
    within(&app.args.pages, path.trim_start_matches('/'))
}

fn within(folder: &Path, relative: &str) -> Option<PathBuf> {
    let is_inside = Path::new(relative)
        .components()
        .all(|part| matches!(part, std::path::Component::Normal(_)));
    let file = folder.join(relative);
    (is_inside && file.is_file()).then_some(file)
}

fn read(file: &Path) -> Reply {
    match std::fs::read(file) {
        Ok(body) => Reply::new(content_type(file), body),
        Err(error) => Reply::status(NOT_FOUND, error.to_string()),
    }
}

fn get(app: &App, asked: &Asked<'_>) -> Reply {
    let path = asked.path;
    if let Some((_, script)) = SCRIPTS.iter().find(|(known, _)| *known == path) {
        return Reply::new(JAVASCRIPT, *script);
    }
    if let Some(name) = path.strip_prefix(DEPENDENCIES) {
        return app.dependencies.chunk(name).map_or_else(
            || Reply::status(NOT_FOUND, "no such dependency"),
            |code| Reply::new(JAVASCRIPT, code.as_bytes()),
        );
    }
    if path.starts_with(MODULES) {
        return module(app, asked);
    }
    let route = app
        .args
        .routes
        .iter()
        .find(|(suffix, _)| path.ends_with(suffix.as_str()));
    if let Some((_, file)) = route {
        return read(file);
    }
    if let Some(file) = path.strip_prefix(FILES).and_then(decode) {
        let file = PathBuf::from(file);
        if !app.is_served_file(&file) {
            return Reply::status(FORBIDDEN, "not a file of the project");
        }
        return read(&file);
    }
    let Some(path) = decode(path) else {
        return Reply::status(NOT_FOUND, "no such path");
    };
    if let Some(file) = page_file(app, &path) {
        let is_script = content_type(&file) == JAVASCRIPT;
        return if is_script {
            Reply::new(JAVASCRIPT, bootstrap(&path))
        } else {
            read(&file)
        };
    }
    let public = app.args.public.as_deref();
    public
        .and_then(|folder| within(folder, path.trim_start_matches('/')))
        .map_or_else(
            || Reply::status(NOT_FOUND, "no such file"),
            |file| read(&file),
        )
}

fn module(app: &App, asked: &Asked<'_>) -> Reply {
    let named = module_of(asked.path, asked.query);
    let Some((page, id)) = named.and_then(|(index, id)| Some((app.page(index)?, id))) else {
        return Reply::status(NOT_FOUND, "no such module");
    };
    let is_file = asked.native.is_some() || !page.is_known(&id);
    if is_file {
        // Also a relative URL of a module, such as `new URL("./a.wasm", import.meta.url)`
        let file = Path::new(split(&id).0);
        if !app.is_served_file(file) {
            return Reply::status(FORBIDDEN, "not a module of the page");
        }
        let reply = read(file);
        let is_found = reply.status == SUCCESS;
        return match asked.native {
            Some(kind) if is_found => Reply { kind, ..reply },
            _ => reply,
        };
    }
    match app.serve_module(&page, &id) {
        Ok(code) => Reply::new(JAVASCRIPT, code),
        Err(error) => {
            eprintln!("web-hot: {error}");
            Reply::status(FAILED, error.to_string())
        }
    }
}

#[cfg(test)]
mod tests;
