//! Everything the Kotlin names are drawn from.

use std::path::Path;

use rayon::prelude::*;

use crate::error::{Error, Result};
use crate::typescript::{Constant, Member, Module};

const AGGREGATOR: &str = "src/protocol/names/message-type.ts";
const CAPABILITY_SOURCE: &str = "src/protocol/names/capability.ts";
const TAG_SOURCE: &str = "src/protocol/names/tag.ts";
const WIRE_KEY_SOURCE: &str = "src/protocol/names/wire-keys.ts";
const AREA_PREFIX: &str = "#src/protocol/areas/";
const STYLE_KEY_FOLDER: &str = "src/protocol/names/";
const STYLE_KEY_PREFIX: &str = "./";
const MODULE_EXTENSION: &str = ".js";

/// One area's messages, in declaration order.
pub(crate) struct Area {
    /// The name of the TS constant, such as `TabsMessageType`.
    pub(crate) constant: String,
    /// The folder-relative path of the area file, such as `web/tabs`.
    pub(crate) file: String,
    pub(crate) entries: Vec<Constant>,
}

pub(crate) struct WireNames {
    /// In the order the aggregator spreads them.
    pub(crate) areas: Vec<Area>,
    pub(crate) version: u32,
    pub(crate) capabilities: Vec<Constant>,
    pub(crate) tags: Vec<Constant>,
    pub(crate) keys: Vec<Constant>,
}

fn constants(root: &Path, file: &str, constant: &str) -> Result<Vec<Constant>> {
    Module::read(root, file)?.parse(|program| program.object(constant)?.constants())
}

fn area(root: &Path, constant: String, specifier: &str) -> Result<Area> {
    let Some(file) = specifier
        .strip_prefix(AREA_PREFIX)
        .and_then(|path| path.strip_suffix(MODULE_EXTENSION))
    else {
        return Err(Error::UnknownArea {
            file: AGGREGATOR,
            constant,
        });
    };
    let entries = constants(root, &format!("src/protocol/areas/{file}.ts"), &constant)?;
    Ok(Area {
        file: file.to_owned(),
        constant,
        entries,
    })
}

/// The style keys: the ones each area file declares where the aggregator spreads it, and its own.
fn style_keys(root: &Path) -> Result<Vec<Constant>> {
    let unknown = |constant: &str| Error::UnknownArea {
        file: WIRE_KEY_SOURCE,
        constant: constant.to_owned(),
    };
    let groups = Module::read(root, WIRE_KEY_SOURCE)?.parse(|program| {
        program
            .object("WireKey")?
            .members()?
            .into_iter()
            .map(|member| match member {
                Member::Constant(constant) => Ok(vec![constant]),
                Member::Spread(name) => {
                    let path = program
                        .import_source(name)
                        .and_then(|specifier| specifier.strip_prefix(STYLE_KEY_PREFIX))
                        .ok_or_else(|| unknown(name))?;
                    constants(root, &format!("{STYLE_KEY_FOLDER}{path}"), name)
                }
            })
            .collect::<Result<Vec<_>>>()
    })?;
    Ok(groups.into_iter().flatten().collect())
}

pub(crate) fn load(root: &Path) -> Result<WireNames> {
    let (spreads, version) = Module::read(root, AGGREGATOR)?.parse(|program| {
        let spreads = program
            .object("MessageType")?
            .members()?
            .into_iter()
            .map(|member| match member {
                Member::Spread(name) => program
                    .import_source(name)
                    .map(|specifier| (name.to_owned(), specifier.to_owned()))
                    .ok_or_else(|| Error::UnknownArea {
                        file: AGGREGATOR,
                        constant: name.to_owned(),
                    }),
                Member::Constant(constant) => Err(Error::UnknownArea {
                    file: AGGREGATOR,
                    constant: constant.name,
                }),
            })
            .collect::<Result<Vec<_>>>()?;
        Ok((spreads, program.integer("PROTOCOL_VERSION")?))
    })?;
    let areas = spreads
        .into_par_iter()
        .map(|(constant, specifier)| area(root, constant, &specifier))
        .collect::<Result<_>>()?;
    Ok(WireNames {
        areas,
        version,
        capabilities: constants(root, CAPABILITY_SOURCE, "Capability")?,
        tags: constants(root, TAG_SOURCE, "Tag")?,
        keys: style_keys(root)?,
    })
}
