//! The host's Kotlin wire names and the style engine's keys, from the `TypeScript` modules of `src/protocol/names`.

mod render;
mod source;

use std::path::Path;

use crate::error::Result;
use crate::output::Output;

const MESSAGE_TYPE_FILE: &str = "host/src/main/kotlin/com/avi12/intellijsvelte/wire/MessageType.kt";
const WEB_MESSAGES_FILE: &str =
    "host/src/main/kotlin/com/avi12/intellijsvelte/wire/web/WebMessages.kt";
const CAPABILITY_FILE: &str = "host/src/main/kotlin/com/avi12/intellijsvelte/wire/Capability.kt";
const TAG_FILE: &str = "host/src/main/kotlin/com/avi12/intellijsvelte/ui/Tag.kt";
const STYLE_KEY_FILE: &str = "host/src/main/kotlin/com/avi12/intellijsvelte/ui/style/StyleKey.kt";

const ENGINE_KEY_FILE: &str = "native/crates/style-engine/src/values/keys/wire.rs";

pub(crate) fn outputs(root: &Path) -> Result<[Output; 6]> {
    let names = source::load(root)?;
    Ok([
        Output {
            path: MESSAGE_TYPE_FILE,
            text: render::message_type(&names.areas, names.version)?,
        },
        Output {
            path: WEB_MESSAGES_FILE,
            text: render::web_messages(&names.areas)?,
        },
        Output {
            path: CAPABILITY_FILE,
            text: render::capability(&names.capabilities)?,
        },
        Output {
            path: TAG_FILE,
            text: render::tag(&names.tags)?,
        },
        Output {
            path: STYLE_KEY_FILE,
            text: render::style_key(&names.keys)?,
        },
        Output {
            path: ENGINE_KEY_FILE,
            text: render::engine_keys(&names.keys)?,
        },
    ])
}
