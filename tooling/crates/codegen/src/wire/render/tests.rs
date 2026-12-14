use crate::typescript::Constant;
use crate::wire::render::{message_type, style_key, web_messages, GENERATED_NOTICE};
use crate::wire::source::Area;

const VERSION: u32 = 7;

fn named(name: &str, value: &str) -> Constant {
    Constant {
        name: name.to_owned(),
        value: value.to_owned(),
    }
}

fn areas() -> [Area; 2] {
    [
        Area {
            constant: "HelloMessageType".to_owned(),
            file: "platform/session".to_owned(),
            entries: vec![named("HELLO", "hello"), named("SHUTDOWN", "shutdown")],
        },
        Area {
            constant: "BadgeMessageType".to_owned(),
            file: "web/badge".to_owned(),
            entries: vec![named("SET_APP_BADGE", "setAppBadge")],
        },
    ]
}

#[test]
fn the_message_type_holds_the_version_and_only_the_areas_outside_the_web_folder() {
    let text = message_type(&areas(), VERSION).unwrap();
    assert!(text.starts_with(GENERATED_NOTICE));
    assert!(text.contains(
        "val PROTOCOL_VERSION: Int get() = 7\n\n  const val HELLO = \"hello\"\n  const val SHUTDOWN = \"shutdown\"\n}"
    ));
    assert!(!text.contains("SET_APP_BADGE"));
}

#[test]
fn a_web_area_becomes_an_object_named_after_its_constant() {
    let text = web_messages(&areas()).unwrap();
    assert!(text.contains(
        "internal object BadgeMessage {\n  const val SET_APP_BADGE = \"setAppBadge\"\n}"
    ));
}

#[test]
fn a_name_that_is_not_a_kotlin_constant_or_a_value_needing_an_escape_fails_naming_it() {
    let name = style_key(&[named("flexGrow", "flexGrow")]).unwrap_err();
    assert!(name.to_string().contains("flexGrow"));
    let value = style_key(&[named("QUOTE", "a\"b")]).unwrap_err();
    assert!(value.to_string().contains("QUOTE"));
}
