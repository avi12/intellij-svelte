use std::path::Path;

use crate::serve::assets::css::{Sheet, Style};

const ORIGIN: &str = "http://localhost:1";

fn read(css: &str, folder: &str) -> Sheet {
    let style = Style {
        origin: ORIGIN,
        folder: Path::new(folder),
        aliases: &[],
    };
    Sheet::read(css, style)
}

#[test]
fn addresses_are_made_absolute_unless_they_are() {
    let css = "a{b:url('./x.png')} c{d:url(/y.png)} e{f:url(data:,z)} g{h:url(#i)}";
    assert_eq!(
        read(css, "/p/styles").rules(),
        "a{b:url(\"http://localhost:1/@file//p/styles/x.png\")} \
         c{d:url(\"http://localhost:1/y.png\")} e{f:url(data:,z)} g{h:url(#i)}"
    );
}

#[test]
fn a_query_or_fragment_stays_outside_the_file_name() {
    assert_eq!(
        read("a{b:url(x.ttf?9a)} c{d:url(../y.svg#z)}", "/p/q").rules(),
        "a{b:url(\"http://localhost:1/@file//p/q/x.ttf?9a\")} \
         c{d:url(\"http://localhost:1/@file//p/y.svg#z\")}"
    );
}

#[test]
fn only_the_address_of_a_url_is_replaced() {
    let css = r#"a{b:url("./x(1).svg" cross-origin(anonymous)) c "url(d)"}"#;
    assert_eq!(
        read(css, "/p").rules(),
        "a{b:url(\"http://localhost:1/@file//p/x(1).svg\" cross-origin(anonymous)) c \"url(d)\"}"
    );
}

#[test]
fn an_edit_of_the_file_an_address_names_changes_the_address() {
    let folder = tempfile::tempdir().unwrap();
    let image = folder.path().join("a b.svg");
    std::fs::write(&image, "<svg/>").unwrap();
    let sheet = || read("a{b:url(a%20b.svg#c)}", folder.path().to_str().unwrap());
    let before = sheet();
    assert_eq!(before.files, std::slice::from_ref(&image));
    assert!(
        before.rules().contains("/a%20b.svg?v="),
        "{}",
        before.rules()
    );
    assert!(before.rules().contains("#c\""), "{}", before.rules());
    std::fs::write(&image, "<svg></svg>").unwrap();
    assert_ne!(sheet().rules(), before.rules());
}

#[test]
fn what_a_sheet_imports_comes_before_its_rules_in_its_conditions() {
    let css = "@charset \"utf-8\";@import \"https://a.b/c.css\" print;@layer x;@import 'd.css' layer(e);f{}";
    let code = read(css, "/p").module("/p/s.css").unwrap();
    assert!(
        code.starts_with("import * as __webHotPart0 from \"d.css?css-part\";\n"),
        "{code}"
    );
    let expected = "const css = \"@import url(\\\"https://a.b/c.css\\\") print;\\n\" + __webHotPart0.remote + \
                    \"@layer x;@layer e{\" + __webHotPart0.rules + \"}\\nf{}\";";
    assert!(code.contains(expected), "{code}");
}
