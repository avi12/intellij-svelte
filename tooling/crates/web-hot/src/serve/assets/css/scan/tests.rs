use crate::serve::assets::css::scan::{scan, Found, Import};

fn addresses(css: &str) -> Vec<String> {
    scan(css)
        .into_iter()
        .filter_map(|found| match found {
            Found::Address { target, .. } => Some(target),
            Found::Import { .. } | Found::Charset { .. } => None,
        })
        .collect()
}

fn imports(css: &str) -> Vec<Import> {
    scan(css)
        .into_iter()
        .filter_map(|found| match found {
            Found::Import { import, .. } => Some(import),
            Found::Address { .. } | Found::Charset { .. } => None,
        })
        .collect()
}

#[test]
fn an_address_is_read_by_the_rules_of_css() {
    let cases: [(&str, &[&str]); 12] = [
        ("a{b:url(x.svg)}", &["x.svg"]),
        ("a{b:URL( 'x.svg' )}", &["x.svg"]),
        (
            r#"a{b:url("./x(1).svg")} c{d:url(y)}"#,
            &["./x(1).svg", "y"],
        ),
        (r#"a{b:url("x.svg" cross-origin(anonymous))}"#, &["x.svg"]),
        (r"a{b:url(./x\ y.svg)}", &["./x y.svg"]),
        (r"a{b:url(\78 .svg)}", &["x.svg"]),
        (r#"a{b:"url(x.svg)";c:url(y)}"#, &["y"]),
        ("/* url(x) */ a{b:url(y)} /* url(z)", &["y"]),
        (
            r#"a{b:image-set("x.png" 1x type("image/png"), url(y.png) 2x)}"#,
            &["x.png", "y.png"],
        ),
        (r#"@font-face{src:local("x"),url(y) format("z")}"#, &["y"]),
        (
            "a{b:url(data:image/svg+xml,%3Cg%20fill=url%23a)}",
            &["data:image/svg+xml,%3Cg%20fill=url%23a"],
        ),
        (
            r#"a{b:url("data:,url(%23a)")} c{d:url(y)}"#,
            &["data:,url(%23a)", "y"],
        ),
    ];
    for (css, expected) in cases {
        assert_eq!(addresses(css), expected, "{css}");
    }
}

#[test]
fn an_import_counts_only_at_the_top_of_the_sheet() {
    let named = |css: &str| -> Vec<String> {
        imports(css)
            .into_iter()
            .map(|import| import.target)
            .collect()
    };
    assert_eq!(
        named("@charset \"utf-8\"; @layer a, b; @import 'x'; @import url(y); @import url(\"z\") print;"),
        ["x", "y", "z"]
    );
    assert_eq!(named("/*\n@import \"x\";\n*/ a{}"), [""; 0]);
    assert_eq!(named("a{} @import \"x\";"), [""; 0]);
    assert_eq!(named("@layer a{} @import \"x\";"), [""; 0]);
    assert_eq!(
        addresses("@namespace svg url(http://www.w3.org/2000/svg);"),
        [""; 0]
    );
}

#[test]
fn the_conditions_of_an_import_become_blocks() {
    let css = "@import 'x' layer(a.b) supports(display: grid) screen and (width > 1px);";
    let [import] = &imports(css)[..] else {
        panic!("one import is there");
    };
    let (opening, closing) = import.wrapping();
    assert_eq!(
        opening,
        "@media screen and (width > 1px){@supports (display: grid){@layer a.b{"
    );
    assert_eq!(closing, "}}}");
    let plain = &imports("@import 'x' layer;")[0];
    assert_eq!(plain.wrapping(), ("@layer {".to_owned(), "}".to_owned()));
    assert_eq!(imports("@import 'x' print")[0].media, "print");
}
