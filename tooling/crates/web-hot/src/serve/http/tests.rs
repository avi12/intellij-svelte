//! A remote server against real requests: every endpoint asks for the token.

use std::ffi::OsString;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::Arc;
use std::time::Duration;

use crate::app::{App, MOUNTS_PATH};
use crate::args::Args;
use crate::serve::http::{listen, CLIENT_PATH, EVENTS_PATH, MESSAGE_PATH};
use crate::urls::{DEPENDENCIES, FILES, MODULES};

const TOKEN: &str = "right-token";
const READ_LIMIT: Duration = Duration::from_secs(5);

fn free_port() -> u16 {
    let socket = TcpListener::bind("127.0.0.1:0").unwrap();
    socket.local_addr().unwrap().port()
}

/// How often another program may take the port between its choice and the server's own listening.
const PORT_TRIES: usize = 20;

/// A server on a folder with one page, and the port it listens on.
fn serve(extra: &[&str]) -> (tempfile::TempDir, u16) {
    let folder = tempfile::tempdir().unwrap();
    std::fs::write(folder.path().join("main.js"), "export {};\n").unwrap();
    std::fs::write(folder.path().join("index.html"), "<p>page</p>").unwrap();
    let path = folder.path().to_str().unwrap().to_owned();
    let listen_on = |port: u16| {
        let port_text = port.to_string();
        let mut arguments = vec!["--root", &path, "--pages", &path, "--port", &port_text];
        if extra.contains(&"--remote") {
            arguments.extend(["--bind", "127.0.0.1"]);
        }
        arguments.extend_from_slice(extra);
        let args = Args::parse(arguments.into_iter().map(OsString::from)).unwrap();
        listen(&Arc::new(App::new(args).unwrap()))
    };
    // A port is free only until another test, or any program, takes it
    let mut ports = std::iter::repeat_with(free_port).take(PORT_TRIES);
    let port = ports.find(|port| listen_on(*port).is_ok()).unwrap();
    (folder, port)
}

/// The status line and the headers of the answer to one request.
fn request(port: u16, method: &str, target: &str, headers: &[&str]) -> String {
    let mut stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
    stream.set_read_timeout(Some(READ_LIMIT)).unwrap();
    let mut text = format!("{method} {target} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\n");
    for header in headers {
        text.push_str(header);
        text.push_str("\r\n");
    }
    text.push_str("Content-Length: 2\r\nConnection: close\r\n\r\n{}");
    stream.write_all(text.as_bytes()).unwrap();
    // An event stream does not end: its head is enough
    let mut buffer = [0_u8; 1024];
    let read = stream.read(&mut buffer).unwrap();
    String::from_utf8_lossy(&buffer[..read]).into_owned()
}

fn endpoints() -> Vec<(&'static str, String)> {
    let owned = |path: &str| path.to_owned();
    vec![
        ("GET", owned("/")),
        ("GET", owned("/index.html")),
        ("GET", owned("/main.js")),
        ("GET", owned(CLIENT_PATH)),
        ("GET", owned(MOUNTS_PATH)),
        ("GET", owned(&format!("{DEPENDENCIES}x.js"))),
        ("GET", owned(&format!("{MODULES}0/x.js"))),
        ("GET", owned(&format!("{FILES}/etc/hosts"))),
        ("GET", owned(&format!("{EVENTS_PATH}?path=/main.js"))),
        ("POST", owned(MESSAGE_PATH)),
        ("OPTIONS", owned(MESSAGE_PATH)),
        ("GET", owned("/nowhere")),
    ]
}

fn status(answer: &str) -> &str {
    answer.split("\r\n").next().unwrap_or("")
}

fn is_unauthorized(answer: &str) -> bool {
    status(answer).contains(" 401 ")
}

#[test]
fn every_endpoint_refuses_a_missing_or_wrong_token() {
    let (_folder, port) = serve(&["--remote", "--token", TOKEN]);
    for (method, target) in endpoints() {
        let sent = |headers: &[&str], target: &str| request(port, method, target, headers);
        assert!(is_unauthorized(&sent(&[], &target)), "{method} {target}");
        let joined = if target.contains('?') { "&" } else { "?" };
        let wrong_query = format!("{target}{joined}token=wrong");
        assert!(is_unauthorized(&sent(&[], &wrong_query)), "{target}");
        let wrong = ["Authorization: Bearer wrong", "X-Web-Hot-Token: wrong"];
        assert!(is_unauthorized(&sent(&wrong, &target)), "{target}");
        let wrong_cookie = ["Cookie: web-hot-token=wrong"];
        assert!(is_unauthorized(&sent(&wrong_cookie, &target)), "{target}");
    }
}

#[test]
fn every_endpoint_takes_the_right_token_in_each_place() {
    let (_folder, port) = serve(&["--remote", "--token", TOKEN]);
    for (method, target) in endpoints() {
        let joined = if target.contains('?') { "&" } else { "?" };
        let in_query = format!("{target}{joined}token={TOKEN}");
        let bearer = format!("Authorization: Bearer {TOKEN}");
        let header = format!("X-Web-Hot-Token: {TOKEN}");
        let cookie = format!("Cookie: a=b; web-hot-token={TOKEN}");
        let tries = [
            (in_query.as_str(), vec![]),
            (target.as_str(), vec![bearer.as_str()]),
            (target.as_str(), vec![header.as_str()]),
            (target.as_str(), vec![cookie.as_str()]),
        ];
        for (path, headers) in tries {
            let answer = request(port, method, path, &headers);
            assert!(!is_unauthorized(&answer), "{method} {path}: {answer}");
            assert!(!status(&answer).is_empty(), "{method} {path}");
        }
    }
}

#[test]
fn a_token_in_the_url_is_kept_in_a_cookie() {
    let (_folder, port) = serve(&["--remote", "--token", TOKEN]);
    let first = request(port, "GET", &format!("/index.html?token={TOKEN}"), &[]);
    assert!(status(&first).contains(" 200 "), "{first}");
    let kept = format!("Set-Cookie: web-hot-token={TOKEN}; Path=/; HttpOnly; SameSite=Strict");
    assert!(
        first.to_lowercase().contains(&kept.to_lowercase()),
        "{first}"
    );
    let next = request(
        port,
        "GET",
        "/index.html",
        &[&format!("Cookie: web-hot-token={TOKEN}")],
    );
    assert!(status(&next).contains(" 200 "), "{next}");
    assert!(!next.to_lowercase().contains("set-cookie"));
}

#[test]
fn a_server_without_remote_asks_for_nothing() {
    let (_folder, port) = serve(&[]);
    let answer = request(port, "GET", "/index.html", &[]);
    assert!(status(&answer).contains(" 200 "), "{answer}");
}

#[test]
fn a_web_view_may_open_the_event_stream_with_the_headers_an_event_source_sends() {
    let (_folder, port) = serve(&[]);
    let answer = request(
        port,
        "OPTIONS",
        EVENTS_PATH,
        &[
            "Origin: vscode-webview://page",
            "Access-Control-Request-Method: GET",
            "Access-Control-Request-Headers: cache-control",
        ],
    );
    let allowed = answer
        .lines()
        .find_map(|line| line.strip_prefix("Access-Control-Allow-Headers: "))
        .unwrap_or_else(|| panic!("{answer}"));
    for header in ["Content-Type", "Cache-Control", "Last-Event-ID"] {
        assert!(allowed.split(", ").any(|name| name == header), "{header}");
    }
}

/// An import whose specifier or options only the running code knows keeps its type.
#[test]
fn a_browser_that_makes_a_module_of_json_itself_gets_the_json() {
    let (folder, port) = serve(&[]);
    std::fs::write(folder.path().join("a.data"), "[1]").unwrap();
    // Any request of the page's opens it
    request(port, "GET", &format!("{EVENTS_PATH}?path=/main.js"), &[]);
    let path = crate::urls::slashed(folder.path());
    let target = format!("{MODULES}0/{path}/a.data");
    let answer = request(port, "GET", &target, &["Sec-Fetch-Dest: json"]);
    assert!(status(&answer).contains(" 200 "), "{answer}");
    assert!(
        answer.contains("Content-Type: application/json"),
        "{answer}"
    );
    let outside = format!("{MODULES}0/{path}/../a.data");
    let refused = request(port, "GET", &outside, &["Sec-Fetch-Dest: json"]);
    assert!(status(&refused).contains(" 403 "), "{refused}");
}
