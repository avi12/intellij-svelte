//! The command line every server built on the core shares, described by `tooling/PROTOCOL.md`.

use std::ffi::OsString;
use std::path::{Path, PathBuf};

use crate::config::{
    canonical, define, Config, Define, Defines, Mapping, ModuleFormat, Profile, ASSIGNMENT,
};
use crate::error::{Error, Result};
use crate::module_id::ModuleId;

/// The arguments, as the usage line writes them after the program's name.
pub(crate) const ARGUMENTS: &str = "--root <project> --entry <file> [--framework <folder>] [--hold <file>] \
    [--watch <folder>] [--ignore <name>] [--alias <prefix>=<path>] [--define <name>=<expression>] [--module <specifier>=<file>] \
    [--input <file>] [--module-format <esm|function>] [--target <engine>] [--adopt]";
/// The one argument that takes no value.
const ADOPT: &str = "--adopt";

#[derive(Debug, Clone, Copy)]
enum Flag {
    Root,
    Entry,
    Framework,
    Hold,
    Watch,
    Ignore,
    Alias,
    Define,
    Module,
    Input,
    ModuleFormat,
    Target,
}

impl Flag {
    const ALL: [Self; 12] = [
        Self::Root,
        Self::Entry,
        Self::Framework,
        Self::Hold,
        Self::Watch,
        Self::Ignore,
        Self::Alias,
        Self::Define,
        Self::Module,
        Self::Input,
        Self::ModuleFormat,
        Self::Target,
    ];

    const fn name(self) -> &'static str {
        match self {
            Self::Root => "--root",
            Self::Entry => "--entry",
            Self::Framework => "--framework",
            Self::Hold => "--hold",
            Self::Watch => "--watch",
            Self::Ignore => "--ignore",
            Self::Alias => "--alias",
            Self::Define => "--define",
            Self::Module => "--module",
            Self::Input => "--input",
            Self::ModuleFormat => "--module-format",
            Self::Target => "--target",
        }
    }
}

#[derive(Default)]
struct Given {
    root: Option<PathBuf>,
    entry: Option<PathBuf>,
    framework: Option<PathBuf>,
    hold: Option<PathBuf>,
    watched: Vec<PathBuf>,
    ignored: Vec<String>,
    aliases: Vec<Mapping>,
    defines: Vec<Define>,
    modules: Vec<Mapping>,
    inputs: Vec<PathBuf>,
    module_format: Option<ModuleFormat>,
    target: Option<String>,
    is_adopting: bool,
}

impl Given {
    fn set(&mut self, flag: Flag, value: OsString) -> Result<()> {
        match flag {
            Flag::Root => self.root = Some(value.into()),
            Flag::Entry => self.entry = Some(value.into()),
            Flag::Framework => self.framework = Some(value.into()),
            Flag::Hold => self.hold = Some(value.into()),
            Flag::Watch => self.watched.push(value.into()),
            Flag::Ignore => self.ignored.push(text(flag, value)?),
            Flag::Alias => self.aliases.push(mapping(flag, value)?),
            Flag::Define => self.defines.push(define(&text(flag, value)?)?),
            Flag::Module => self.modules.push(mapping(flag, value)?),
            Flag::Input => self.inputs.push(value.into()),
            Flag::ModuleFormat => self.module_format = Some(module_format(flag, value)?),
            Flag::Target => self.target = Some(text(flag, value)?),
        }
        Ok(())
    }
}

fn module_format(flag: Flag, value: OsString) -> Result<ModuleFormat> {
    let value = text(flag, value)?;
    ModuleFormat::ALL
        .into_iter()
        .find(|format| format.name() == value)
        .ok_or_else(|| Error::Usage(format!("{} is esm or function", flag.name())))
}

fn text(flag: Flag, value: OsString) -> Result<String> {
    value
        .into_string()
        .map_err(|_| Error::Usage(format!("{} needs Unicode text", flag.name())))
}

/// The aliased folders the root does not hold: their sources are the project's too, so their edits
/// must be seen.
pub fn outside_folders<'a>(
    root: &'a Path,
    aliases: &'a [Mapping],
) -> impl Iterator<Item = PathBuf> + 'a {
    aliases
        .iter()
        .filter_map(|(_, target)| canonical(target).ok())
        .filter(move |folder| folder.is_dir() && !folder.starts_with(root))
}

fn mapping(flag: Flag, value: OsString) -> Result<Mapping> {
    let value = text(flag, value)?;
    value
        .split_once(ASSIGNMENT)
        .map(|(from, to)| (from.to_owned(), PathBuf::from(to)))
        .ok_or_else(|| Error::Usage(format!("{} needs <specifier>=<path>", flag.name())))
}

/// The project the command line describes, and the files `--input` names.
pub(crate) fn parse(
    arguments: impl IntoIterator<Item = OsString>,
    profile: Profile,
) -> Result<(Config, Vec<PathBuf>)> {
    let mut given = Given::default();
    let mut remaining = arguments.into_iter();
    while let Some(argument) = remaining.next() {
        let is_switch = argument == ADOPT;
        if is_switch {
            given.is_adopting = true;
            continue;
        }
        let Some(flag) = Flag::ALL.into_iter().find(|flag| argument == flag.name()) else {
            let message = format!("unknown argument {}", argument.display());
            return Err(Error::Usage(message));
        };
        let Some(value) = remaining.next() else {
            return Err(Error::Usage(format!("{} needs a value", flag.name())));
        };
        given.set(flag, value)?;
    }
    let required = |value: Option<PathBuf>, flag: Flag| {
        value.ok_or_else(|| Error::Usage(format!("{} is required", flag.name())))
    };
    let root = canonical(&required(given.root, Flag::Root)?)?;
    let entry = canonical(&root.join(required(given.entry, Flag::Entry)?))?;
    let framework = given.framework.as_deref().map(canonical).transpose()?;
    let mut watched = given
        .watched
        .iter()
        .map(|folder| canonical(folder))
        .collect::<Result<Vec<_>>>()?;
    watched.extend(outside_folders(&root, &given.aliases));
    let mut defines = Defines::new(&given.defines)?;
    if let Some(target) = &given.target {
        defines = defines.for_engine(target)?;
    }
    let config = Config {
        entry: ModuleId::from_path(&entry)?,
        root,
        framework,
        hold: given.hold,
        watched,
        ignored: given.ignored,
        aliases: given.aliases,
        defines,
        modules: given.modules,
        is_adopting: given.is_adopting,
        profile,
        module_format: given.module_format.unwrap_or_default(),
    };
    Ok((config, given.inputs))
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use crate::cli::outside_folders;
    use crate::config::canonical;

    #[test]
    fn aliased_folders_outside_the_root_are_watched() -> Result<(), Box<dyn std::error::Error>> {
        let base = tempfile::tempdir()?;
        let root = base.path().join("plugin");
        let shared = base.path().join("shared");
        for folder in [&root.join("src"), &shared] {
            std::fs::create_dir_all(folder)?;
        }
        let file = base.path().join("single.ts");
        std::fs::write(&file, "")?;
        let aliases = [
            ("inside".to_owned(), root.join("src")),
            ("shared".to_owned(), shared.clone()),
            ("file".to_owned(), file),
            ("gone".to_owned(), PathBuf::from("no-such-folder")),
        ];
        let aliases = aliases.map(|(from, to)| (from, canonical(&to).unwrap_or(to)));
        let root = canonical(&root)?;
        let found: Vec<_> = outside_folders(&root, &aliases).collect();
        assert_eq!(found, [canonical(&shared)?]);
        Ok(())
    }
}
