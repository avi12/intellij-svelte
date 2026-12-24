//! A served project with a stand-in for Svelte, whose preprocessors are one `markup` function.

use std::ffi::OsString;
use std::sync::mpsc::Receiver;
use std::time::Duration;

use serde_json::Value;

use crate::app::App;
use crate::args::Args;
use crate::wire::PageReport;

mod bundled;
mod prebundled;
mod styles;
mod transforms;

/// How long a test waits for what an edit sends the browser.
const EVENT_WAIT: Duration = Duration::from_secs(20);
/// How long a test waits to say that an edit sends nothing.
const QUIET: Duration = Duration::from_secs(2);

const COMPILER: &str = r#"
export const preprocess = (source, { markup }, { filename }) => markup({ content: source, filename });
export const compile = source => ({
  js: { code: `export default ${JSON.stringify(source)};`, map: { toUrl: () => "" } },
  warnings: []
});
export const compileModule = compile;
"#;

const REACTIVITY: &str = "export const createSubscriber = () => () => {};";

/// Puts the partial's text where the component names it, as Sass does with `@use`.
fn config(mark: &str) -> String {
    format!(
        r#"import {{ readFileSync }} from "node:fs";
const mark = "{mark}";
export default {{
  preprocess: {{
    markup({{ content }}) {{
      const partial = new URL("./_partial.scss", import.meta.url);
      const code = content.replace("@use", `${{mark}} ${{readFileSync(partial, "utf8")}}`);
      return {{ code, dependencies: ["_partial.scss"] }};
    }}
  }}
}};
"#
    )
}

const UNTYPED: &str = "export default { preprocess: { markup: () => ({ code: \"untyped\" }) } };";

struct Served {
    folder: tempfile::TempDir,
    app: App,
    events: Receiver<String>,
}

impl Served {
    fn start(config_name: &str) -> Self {
        Self::start_with(config_name, &config("first"))
    }

    fn start_with(config_name: &str, settings: &str) -> Self {
        Self::start_among(config_name, settings, &[])
    }

    fn start_among(config_name: &str, settings: &str, files: &[(&str, &str)]) -> Self {
        Self::start_asking(config_name, settings, files, &[])
    }

    /// `extra` are more arguments of the server, run in the project's folder.
    fn start_asking(
        config_name: &str,
        settings: &str,
        files: &[(&str, &str)],
        extra: &[&str],
    ) -> Self {
        let folder = tempfile::tempdir().unwrap();
        let write = |path: &str, content: &str| {
            let file = folder.path().join(path);
            std::fs::create_dir_all(file.parent().unwrap()).unwrap();
            std::fs::write(file, content).unwrap();
        };
        write("package.json", r#"{"type":"module"}"#);
        write(
            "node_modules/svelte/package.json",
            r#"{"type":"module","exports":{"./compiler":"./compiler.js","./reactivity":"./reactivity.js"}}"#,
        );
        write("node_modules/svelte/reactivity.js", REACTIVITY);
        write("node_modules/svelte/compiler.js", COMPILER);
        write(config_name, settings);
        write("main.js", "import \"./App.svelte\";");
        write("App.svelte", "<style>@use</style>");
        write("_partial.scss", "red");
        for (path, content) in files {
            write(path, content);
        }
        let root = folder.path().as_os_str().to_owned();
        let mut arguments = vec![
            OsString::from("--root"),
            root.clone(),
            OsString::from("--pages"),
            root,
            OsString::from("--port"),
            OsString::from("1"),
        ];
        arguments.extend(extra.iter().map(OsString::from));
        let app = App::new(Args::parse(arguments).unwrap()).unwrap();
        let page = app.open(&folder.path().join("main.js")).unwrap();
        let events = page.connect().unwrap();
        events.recv_timeout(EVENT_WAIT).unwrap();
        Self {
            folder,
            app,
            events,
        }
    }

    fn component(&self) -> String {
        let page = self.app.page(0).unwrap();
        let entry = page.entry.clone();
        entry.replace("main.js", "App.svelte")
    }

    fn served(&self) -> String {
        let page = self.app.page(0).unwrap();
        self.app.serve_module(&page, &self.component()).unwrap()
    }

    /// The code a page's module is served as, by its path in the project.
    fn module(&self, path: &str) -> String {
        let page = self.app.page(0).unwrap();
        let id = page.entry.replace("main.js", path);
        self.app.serve_module(&page, &id).unwrap()
    }

    /// The next command the browser is sent, which it says it ran.
    fn next_event(&self) -> Value {
        let event = self.events.recv_timeout(EVENT_WAIT).unwrap();
        self.app.page(0).unwrap().report(&PageReport::Applied {
            is_ok: true,
            message: None,
        });
        serde_json::from_str(&event).unwrap()
    }

    /// Writes the file, with the module at `path` accepting its own update, and returns the event.
    fn edit_under(&self, path: &str, edited: &str, content: &str) -> Value {
        let page = self.app.page(0).unwrap();
        page.report(&PageReport::Accepts {
            id: page.entry.replace("main.js", path),
            dependency: None,
        });
        std::fs::write(self.folder.path().join(edited), content).unwrap();
        self.next_event()
    }

    /// Writes the file and returns the update it sends, with the component accepting its own.
    fn edit(&self, path: &str, content: &str) -> Value {
        let id = self.component();
        let page = self.app.page(0).unwrap();
        page.report(&PageReport::Accepts {
            id: id.clone(),
            dependency: None,
        });
        std::fs::write(self.folder.path().join(path), content).unwrap();
        let event = self.next_event();
        assert_eq!(event["type"], "update", "{event}");
        assert_eq!(event["boundaries"][0]["id"], id.as_str(), "{event}");
        event
    }
}

#[test]
fn an_edit_of_a_preprocessor_dependency_swaps_the_component() {
    let served = Served::start("svelte.config.js");
    assert!(served.served().contains("first red"));
    served.edit("_partial.scss", "blue");
    let code = served.served();
    assert!(code.contains("first blue"), "{code}");
}

#[test]
fn preprocess_is_read_from_a_typescript_config() {
    // Only a TypeScript file may say a type
    let typed = format!(
        "const typed: string = \"\";
{}",
        config("first")
    );
    let code = Served::start_with("svelte.config.ts", &typed).served();
    assert!(code.contains("first red"), "{code}");
}

#[test]
fn preprocess_is_read_from_a_module_config() {
    let served = Served::start_with("svelte.config.mjs", UNTYPED);
    let code = served.served();
    assert!(code.contains("untyped"), "{code}");
}

#[test]
fn an_edit_of_the_svelte_config_swaps_the_component() {
    let served = Served::start("svelte.config.js");
    served.edit("svelte.config.js", &config("second"));
    let code = served.served();
    assert!(code.contains("second red"), "{code}");
}

/// A preprocessor that puts what `mark.js` or `mark.cjs` says in front of the component.
const FROM_HELPER: &str = "import mark from \"./mark.js\";
export default { preprocess: { markup: ({ content }) => ({ code: mark + content }) } };";
const COMMON_JS: &str = "const mark = require(\"./mark.cjs\");
module.exports = { preprocess: { markup: ({ content }) => ({ code: mark + content }) } };";

#[test]
fn a_config_added_where_none_was_swaps_the_component() {
    let served = Served::start_with("unrelated.js", "");
    assert!(served.served().contains("<style>@use"));
    served.edit("svelte.config.mjs", UNTYPED);
    let code = served.served();
    assert!(code.contains("untyped"), "{code}");
}

#[test]
fn an_edit_of_a_module_the_config_imports_swaps_the_component() {
    let files = [("mark.js", "export default \"first\";")];
    let served = Served::start_among("svelte.config.js", FROM_HELPER, &files);
    served.edit("mark.js", "export default \"second\";");
    let code = served.served();
    assert!(code.contains("second<style>"), "{code}");
}

#[test]
fn an_edit_of_a_common_js_config_or_its_module_swaps_the_component() {
    let files = [("mark.cjs", "module.exports = \"first\";")];
    let served = Served::start_among("svelte.config.cjs", COMMON_JS, &files);
    served.edit("mark.cjs", "module.exports = \"second\";");
    assert!(served.served().contains("second<style>"));
    served.edit(
        "svelte.config.cjs",
        &COMMON_JS.replace("mark + ", "\"third\" + "),
    );
    let code = served.served();
    assert!(code.contains("third<style>"), "{code}");
}

#[test]
fn an_edit_of_a_partial_of_a_dependency_swaps_the_component() {
    let partial = "node_modules/theme/_partial.scss";
    let settings = config("first").replace("./_partial.scss", &format!("./{partial}"));
    let settings = settings.replace("[\"_partial.scss\"]", &format!("[\"{partial}\"]"));
    let served = Served::start_among("svelte.config.js", &settings, &[(partial, "green")]);
    assert!(served.served().contains("first green"));
    served.edit(partial, "blue");
    let code = served.served();
    assert!(code.contains("first blue"), "{code}");
}

/// An update would only swap what changed into a page that runs none of the current code.
#[test]
fn a_page_that_is_behind_is_run_whole_until_it_runs() {
    let served = Served::start("svelte.config.js");
    let page = served.app.page(0).unwrap();
    page.report(&PageReport::Accepts {
        id: served.component(),
        dependency: None,
    });
    page.report(&PageReport::Broken);
    let edit = |content: &str, is_ok: bool| -> Value {
        std::fs::write(served.folder.path().join("_partial.scss"), content).unwrap();
        let event = served.events.recv_timeout(EVENT_WAIT).unwrap();
        page.report(&PageReport::Applied {
            is_ok,
            message: None,
        });
        serde_json::from_str(&event).unwrap()
    };
    assert_eq!(edit("blue", false)["type"], "restart");
    assert_eq!(edit("green", true)["type"], "restart");
    page.report(&PageReport::Accepts {
        id: served.component(),
        dependency: None,
    });
    assert_eq!(edit("pink", true)["type"], "update");
}

#[test]
fn a_page_is_never_told_to_reload_whether_or_not_a_module_accepts_the_edit() {
    let served = Served::start("svelte.config.js");
    // Nothing accepts: the edit reaches the entry, which runs again in the page
    std::fs::write(served.folder.path().join("_partial.scss"), "blue").unwrap();
    let reached = served.next_event();
    assert_eq!(reached["type"], "restart", "{reached}");
    // A module that accepts takes the next one alone
    let accepted = served.edit("_partial.scss", "green");
    assert_eq!(accepted["type"], "update", "{accepted}");
}

#[test]
fn a_failure_of_the_compiler_says_where_it_is_and_shows_the_lines() {
    let compiler = "export const compile = () => {
  throw Object.assign(new Error(\"Unexpected token\"), { start: { line: 5, column: 8 }, frame: \"5: a = ;\" });
};";
    let files = [("node_modules/svelte/compiler.js", compiler)];
    let served = Served::start_among("unrelated.js", "", &files);
    let page = served.app.page(0).unwrap();
    let failure = served.app.serve_module(&page, &served.component());
    let message = failure.unwrap_err().to_string();
    assert!(
        message.contains("App.svelte:5:8: Unexpected token\n5: a = ;"),
        "{message}"
    );
}
