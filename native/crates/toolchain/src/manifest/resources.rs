//! `planResources`: the copies of `resources` into the plugin's resources (themes, colour schemes,
//! keymaps, live and file templates, bundles, icons).

use std::collections::HashSet;
use std::path::Path;

use rayon::prelude::*;

use crate::error::{Error, Result};
use crate::javascript::path::{is_absolute, posix_normalize, resolve};
use crate::manifest::declarative::Resource;
use crate::manifest::files::{HostPlace, PlannedFile};

/// The descriptor the build writes itself.
const RESERVED: &str = "META-INF/plugin.xml";

/// Where a resource goes, as a path inside the resources: slashes forward, normalized, no leading
/// slash.
fn normalise(to: &str) -> String {
    let normalized = posix_normalize(&to.replace('\\', "/"));
    normalized.trim_start_matches('/').to_owned()
}

/// A resource's source and target, with whether its source exists.
struct Located<'resource> {
    to: &'resource str,
    source: String,
    is_present: bool,
}

/// Finds a resource's source on disk.
fn locate<'resource>(resource: &'resource Resource, root: &str) -> Located<'resource> {
    let (from, to) = match resource {
        Resource::Same(from) => (from.as_str(), from.as_str()),
        Resource::Moved { from, to } => (from.as_str(), to.as_deref().unwrap_or(from)),
    };
    let source = resolve(&[root, from]);
    let is_present = Path::new(&source).exists();
    Located {
        to,
        source,
        is_present,
    }
}

/// `planResources({ resources, root })`: the copies, or the first entry whose file is missing, or
/// whose target leaves the resources, repeats another or is the descriptor the build writes.
pub fn plan_resources(resources: &[Resource], root: &str) -> Result<Vec<PlannedFile>> {
    let located: Vec<Located<'_>> = resources
        .par_iter()
        .map(|resource| locate(resource, root))
        .collect();
    let mut seen = HashSet::with_capacity(located.len());
    let mut planned = Vec::with_capacity(located.len());
    for (i, resource) in located.into_iter().enumerate() {
        let key = format!("resources[{i}]");
        if !resource.is_present {
            return Err(Error::Build(format!(
                "{key}.from: {} does not exist; a resource is a file or folder relative to {root}",
                resource.source
            )));
        }
        let to = resource.to;
        let target = normalise(to);
        let is_outside = is_absolute(to.trim_start_matches(['/', '\\']))
            || target.starts_with("..")
            || target == ".";
        if is_outside {
            return Err(Error::Build(format!(
                "{key}: \"{to}\" is outside the plugin's resources; give `to` a relative path like themes/my.theme.json"
            )));
        }
        let is_reserved = target == RESERVED;
        if is_reserved {
            return Err(Error::Build(format!(
                "{key}: {RESERVED} is written by the build; say it through `manifest` and `declarative`"
            )));
        }
        if seen.contains(&target) {
            return Err(Error::Build(format!(
                "{key}: another resource already goes to \"{target}\"; give one of them a different `to`"
            )));
        }
        let to = format!("{}/{target}", HostPlace::Resources.path());
        seen.insert(target);
        planned.push(PlannedFile::Copy {
            from: resource.source,
            to,
        });
    }
    Ok(planned)
}
