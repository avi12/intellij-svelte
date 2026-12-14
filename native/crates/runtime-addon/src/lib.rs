//! The Node addon every intellij-svelte plugin ships.
//!
//! `src/native-addon` loads it; in a dev run a rebuild is swapped into the running plugin. It holds
//! no state that JavaScript cannot give again, so a swap loses nothing. What crosses as JSON is
//! read into the engine's own types, which reject what they do not know.

pub mod css;
pub mod raster;

use napi::{Error, Result, Status};
use napi_derive::napi;
use serde::de::DeserializeOwned;
use style_engine::cascade::BoxSize;
use style_engine::engine::{Engine, Operation, Source};
use style_engine::environment::HostEnvironment;
use style_engine::selectors::parts::HostState;

/// The addon's version, which the loader logs and a swap test tells builds apart by.
#[napi]
#[must_use]
pub fn addon_version() -> String {
    env!("CARGO_PKG_VERSION").to_owned()
}

/// The MIME type of what the first bytes of a picture or video are, from the content alone and
/// never the file name; `null` for anything that is no supported media.
#[napi]
#[must_use]
pub fn sniff_media(head: &[u8]) -> Option<String> {
    media_sniff::sniff_bytes(head).map(|kind| kind.mime().to_owned())
}

/// What a file's first bytes are, and the extension its name should have when it names another
/// format.
#[napi(object)]
pub struct SniffedMedia {
    /// The MIME type of the content.
    pub mime: String,
    /// The extension the content should have, without the dot, when the file's name disagrees.
    pub expected_extension: Option<String>,
}

/// What the first bytes of a file are, and whether its extension (no dot, any case) fits; `null`
/// for anything that is no supported media.
#[napi]
#[must_use]
pub fn sniff_media_file(head: &[u8], extension: String) -> Option<SniffedMedia> {
    let sniffed = media_sniff::sniff_with_extension(
        head,
        Some(extension).filter(|name| !name.is_empty()).as_deref(),
    )?;
    Some(SniffedMedia {
        mime: sniffed.kind.mime().to_owned(),
        expected_extension: sniffed
            .mismatch
            .map(|mismatch| mismatch.expected.to_owned()),
    })
}

/// A picture's size in pixels, as its header says.
#[napi(object)]
pub struct PictureSize {
    /// Pixels across.
    pub width: f64,
    /// Pixels down.
    pub height: f64,
}

/// How large the picture in `bytes` (the start of the file, or all of it) says it is, read from
/// its header and never decoded; `null` for a video, a kind with no size in its header, or an SVG
/// with no absolute size.
#[napi]
#[must_use]
pub fn image_size(bytes: &[u8]) -> Option<PictureSize> {
    media_sniff::image_size(bytes).map(|size| PictureSize {
        width: size.width,
        height: size.height,
    })
}

/// An element's new `style`.
#[napi(object)]
pub struct StyleChange {
    /// The element's native id.
    pub id: u32,
    /// The style object as JSON; absent takes it back.
    pub style: Option<String>,
}

/// What a flush changed.
#[napi(object)]
pub struct Flush {
    /// The elements whose style changed, in tree order.
    pub styles: Vec<StyleChange>,
    /// Elements whose `state` events are wanted.
    pub states_wanted: Vec<u32>,
    /// Elements whose size is wanted: new roots and containers.
    pub sizes_wanted: Vec<u32>,
    /// What is wrong, each message once.
    pub problems: Vec<String>,
}

fn read<T: DeserializeOwned>(json: &str, what: &str) -> Result<T> {
    serde_json::from_str(json)
        .map_err(|error| Error::new(Status::InvalidArg, format!("{what}: {error}")))
}

/// The style engine of one plugin.
#[napi]
#[derive(Default)]
pub struct StyleEngine {
    engine: Engine,
}

#[napi]
#[expect(
    clippy::needless_pass_by_value,
    reason = "a JavaScript string reaches Rust only as an owned `String`"
)]
impl StyleEngine {
    /// An engine with no sheets and an empty tree.
    #[napi(constructor)]
    #[must_use]
    pub fn new() -> Self {
        Self::default()
    }

    /// Registers or replaces a stylesheet; `scope` is a component's scope class.
    #[napi]
    pub fn set_stylesheet(&mut self, file: String, css: String, scope: Option<String>) {
        self.engine.set_stylesheets(&[Source {
            file: &file,
            css: &css,
            scope: scope.as_deref(),
        }]);
    }

    /// Forgets a stylesheet.
    #[napi]
    pub fn remove_stylesheet(&mut self, file: String) {
        self.engine.remove_stylesheet(&file);
    }

    /// Whether the IDE's theme is dark.
    #[napi]
    pub fn set_dark(&mut self, is_dark: bool) {
        self.engine.set_dark(is_dark);
    }

    /// Takes the host's `environmentChanged` payload as JSON.
    #[napi]
    pub fn set_environment(&mut self, json: String) -> Result<()> {
        let host: HostEnvironment = read(&json, "the environment")?;
        self.engine.set_environment(&host);
        Ok(())
    }

    /// Follows a batch of tree operations, a JSON array.
    #[napi]
    pub fn apply(&mut self, json: String) -> Result<()> {
        let operations: Vec<Operation> = read(&json, "the operations")?;
        self.engine.apply(operations);
        Ok(())
    }

    /// Records a size the host reported.
    #[napi]
    pub fn resize(&mut self, id: u32, width: f64, height: f64) {
        self.engine.resize(id, BoxSize { width, height });
    }

    /// Records the states the host reported, a JSON array.
    #[napi]
    pub fn set_states(&mut self, id: u32, json: String) -> Result<()> {
        let states: Vec<HostState> = read(&json, "the states")?;
        self.engine.set_states(id, &states);
        Ok(())
    }

    /// Styles what was invalidated.
    #[napi]
    pub fn flush(&mut self) -> Flush {
        let result = self.engine.flush();
        let mut sizes_wanted = result.roots;
        sizes_wanted.extend(result.containers);
        Flush {
            styles: result
                .styles
                .into_iter()
                .map(|(id, style)| StyleChange { id, style })
                .collect(),
            states_wanted: result.states_wanted,
            sizes_wanted,
            problems: result.problems,
        }
    }
}
