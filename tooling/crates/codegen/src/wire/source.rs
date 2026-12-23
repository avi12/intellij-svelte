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
        keys: constants(root, WIRE_KEY_SOURCE, "WireKey")?,
    })
}
