//! Import resolution: tsconfig paths, package exports under the contract's conditions.

use std::path::{Path, PathBuf};

use oxc_resolver::{
    AliasValue, ResolveError, ResolveOptions, Resolver, TsconfigDiscovery, TsconfigOptions,
    TsconfigReferences,
};
use url::Url;

use crate::config::{Config, Mapping, TypeScriptSettings};
use crate::error::{Error, Result};
use crate::module_id::ModuleId;

const EXTENSIONS: [&str; 6] = [".ts", ".tsx", ".js", ".mts", ".mjs", ".json"];
/// TypeScript lets an import name the JavaScript file its source will become; a file that exists under the written
/// name wins, as in Vite.
const EXTENSION_ALIASES: [(&str, &[&str]); 3] = [
    (".js", &[".js", ".ts", ".tsx"]),
    (".jsx", &[".jsx", ".tsx"]),
    (".mjs", &[".mjs", ".mts"]),
];
const KEPT_SCHEMES: [&str; 2] = ["node:", "data:"];
const TSCONFIG: &str = "tsconfig.json";

/// Where an import leads.
#[derive(Debug, PartialEq, Eq)]
pub(crate) enum Target {
    /// A module this server serves.
    Project(ModuleId),
    /// A dependency file the runtime imports natively.
    Dependency(Url),
    /// A Node builtin, a data URL or a specifier the host answers, left as written.
    Kept(String),
}

/// The `jsxImportSource` of the `tsconfig.json` in `root`.
pub(crate) fn jsx_import_source(root: &Path) -> Option<String> {
    let found = Resolver::default().resolve_tsconfig(root.join(TSCONFIG));
    found.ok()?.compiler_options.jsx_import_source.clone()
}

/// The resolver of one project.
pub(crate) struct ProjectResolver {
    inner: Resolver,
    root: PathBuf,
    modules: Vec<Mapping>,
    kept: Vec<String>,
    is_serving_dependencies: bool,
}

impl ProjectResolver {
    pub(crate) fn new(config: &Config) -> Self {
        let root = &config.root;
        let config_file = root.join(TSCONFIG);
        let tsconfig = config_file.is_file().then_some({
            TsconfigDiscovery::Manual(TsconfigOptions {
                config_file,
                references: TsconfigReferences::Auto,
            })
        });
        let owned = |values: &[&str]| values.iter().map(ToString::to_string).collect::<Vec<_>>();
        let inner = Resolver::new(ResolveOptions {
            tsconfig,
            condition_names: config.profile.conditions.clone(),
            main_fields: config.profile.main_fields.clone(),
            alias_fields: config
                .profile
                .alias_fields
                .iter()
                .map(|field| vec![field.clone()])
                .collect(),
            extensions: owned(&EXTENSIONS),
            extension_alias: EXTENSION_ALIASES
                .iter()
                .map(|(from, to)| ((*from).to_owned(), owned(to)))
                .collect(),
            builtin_modules: true,
            alias: config
                .aliases
                .iter()
                .map(|(find, target)| {
                    let target = target.to_string_lossy().into_owned();
                    (find.clone(), vec![AliasValue::Path(target)])
                })
                .collect(),
            ..ResolveOptions::default()
        });
        Self {
            inner,
            root: root.clone(),
            modules: config.modules.clone(),
            kept: config.profile.kept.clone(),
            is_serving_dependencies: config.profile.is_serving_dependencies,
        }
    }

    /// What the project's `tsconfig.json` says of its scripts, its defaults when there is none.
    pub(crate) fn typescript(&self) -> TypeScriptSettings {
        let Ok(found) = self.inner.resolve_tsconfig(self.root.join(TSCONFIG)) else {
            return TypeScriptSettings::default();
        };
        let options = &found.compiler_options;
        TypeScriptSettings {
            jsx_import_source: options.jsx_import_source.clone(),
            is_verbatim: options.verbatim_module_syntax.unwrap_or_default(),
        }
    }

    /// Forgets what was read from disk, after files changed.
    pub(crate) fn clear_cache(&self) {
        self.inner.clear_cache();
    }

    pub(crate) fn resolve(&self, importer: &ModuleId, specifier: &str) -> Result<Target> {
        let has_kept_scheme = KEPT_SCHEMES
            .iter()
            .any(|scheme| specifier.starts_with(scheme));
        let is_kept_name = self.kept.iter().any(|name| {
            let is_prefix = name.ends_with('/');
            name == specifier || (is_prefix && specifier.starts_with(name.as_str()))
        });
        let is_kept = has_kept_scheme || is_kept_name;
        if is_kept {
            return Ok(Target::Kept(specifier.to_owned()));
        }
        if let Some((_, file)) = self.modules.iter().find(|(name, _)| name == specifier) {
            return self.target_of(file, None);
        }
        // `/lib/a` is read from the project root unless it already names a file on disk
        let path = specifier
            .split_once('?')
            .map_or(specifier, |(path, _)| path);
        let rooted = specifier
            .strip_prefix('/')
            .filter(|_| !Path::new(path).exists())
            .map(|rest| format!("./{rest}"));
        let found = match &rooted {
            Some(relative) => self.inner.resolve(&self.root, relative),
            None => self.inner.resolve_file(importer.as_path(), specifier),
        };
        let resolved = match found {
            Ok(resolution) => resolution,
            Err(ResolveError::Builtin { resolved, .. }) => return Ok(Target::Kept(resolved)),
            Err(error) => {
                return Err(Error::Resolve {
                    specifier: specifier.to_owned(),
                    importer: importer.to_string(),
                    reason: error.to_string(),
                })
            }
        };
        let query = resolved.query().map(str::to_owned);
        let query = query.as_deref();
        let resolved = resolved.into_path_buf();
        if !ModuleId::from_path(&resolved)?.is_dependency() {
            return self.target_of(&resolved, query);
        }
        // A bare dependency resolves from the project root first, so there is one copy of it
        let from_root = is_bare(specifier)
            .then(|| self.inner.resolve(&self.root, specifier).ok())
            .flatten()
            .map(oxc_resolver::Resolution::into_path_buf);
        self.target_of(&from_root.unwrap_or(resolved), query)
    }

    /// Where a file leads: a module the server serves, or one the host imports itself.
    fn target_of(&self, file: &Path, query: Option<&str>) -> Result<Target> {
        let id = ModuleId::from_path(file)?.with_query(query);
        let is_served = self.is_serving_dependencies || !id.is_imported_by_host();
        if is_served {
            return Ok(Target::Project(id));
        }
        Url::from_file_path(file)
            .map(Target::Dependency)
            .map_err(|()| Error::ModulePath(file.to_path_buf()))
    }
}

fn is_bare(specifier: &str) -> bool {
    !specifier.starts_with(['.', '/', '#']) && !Path::new(specifier).is_absolute()
}

#[cfg(test)]
mod tests;
