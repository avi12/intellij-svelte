use crate::theme::keys::{
    bundled_theme, bundled_ui_keys, scheme_keys, ui_metadata, wildcard_keys, UiKey,
};

#[test]
fn the_ides_files_give_the_ui_keys_the_scheme_keys_and_the_wildcard_keys() {
    let documented = ui_metadata(
        "metadata",
        r#"{ "ui": [{ "key": "A.b", "description": "d" }, { "key": "C.d" }] }"#,
    )
    .unwrap();
    let key = |key: &str, description: Option<&str>| UiKey {
        key: key.to_owned(),
        description: description.map(str::to_owned),
        since: None,
    };
    assert_eq!(documented, [key("A.b", Some("d")), key("C.d", None)]);

    let nested = bundled_theme(
        "nested",
        r##"{ "ui": { "*": { "x": 1 }, "A": { "b": "#fff", "c": { "d": 1 } }, "E.f": 2 } }"##,
    )
    .unwrap();
    let keys: Vec<String> = bundled_ui_keys(&[nested]).into_iter().collect();
    assert_eq!(keys, ["E.f", "A.b", "A.c.d"]);

    let themes = [
        bundled_theme("star", r##"{ "ui": { "*": { "background": "#fff" } } }"##).unwrap(),
        bundled_theme("empty", "{}").unwrap(),
    ];
    assert_eq!(wildcard_keys(&themes), ["background"]);

    let (colors, attributes) = scheme_keys(
        r#"<component><scheme name="Default"><colors><option name="CARET_COLOR" value="0"/></colors>
      <attributes><option name="DEFAULT_KEYWORD"><value><option name="FOREGROUND" value="000080"/></value></option>
      <option name="DEFAULT_STRING" baseAttributes="DEFAULT_KEYWORD"/></attributes></scheme></component>"#,
    )
    .unwrap();
    assert_eq!(colors, ["CARET_COLOR"]);
    assert_eq!(attributes, ["DEFAULT_KEYWORD", "DEFAULT_STRING"]);
}
