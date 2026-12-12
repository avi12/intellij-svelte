//! Compiles Kotlin sources with the compiler the host is built with, found in Gradle's cache, so
//! the corpus holds the class files a real build writes.

use std::collections::hash_map::DefaultHasher;
use std::ffi::OsString;
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::process::Command;

use crate::jvm::classes::jar::{class_name, Entries};

/// The compiler's entry point.
const COMPILER_MAIN: &str = "org.jetbrains.kotlin.cli.jvm.K2JVMCompiler";
/// What the host's own build passes, so lambdas are classes that a rebuild can swap.
const COMPILER_FLAGS: [&str; 4] = [
    "-Xlambdas=class",
    "-Xsam-conversions=class",
    "-jvm-default=no-compatibility",
    "-no-reflect",
];
/// The jars the compiler itself needs, by group and artifact.
const COMPILER_JARS: [(&str, &str); 6] = [
    ("org.jetbrains.kotlin", "kotlin-compiler-embeddable"),
    ("org.jetbrains.kotlin", "kotlin-script-runtime"),
    ("org.jetbrains.kotlin", "kotlin-daemon-embeddable"),
    ("org.jetbrains.kotlinx", "kotlinx-coroutines-core-jvm"),
    ("org.jetbrains.intellij.deps", "trove4j"),
    ("org.jetbrains", "annotations"),
];

/// One source file: its name and its text.
pub(super) type Source = (&'static str, &'static str);

pub(super) struct Kotlinc {
    java: PathBuf,
    compiler: OsString,
    stdlib: PathBuf,
    cache: PathBuf,
    version: String,
}

fn home() -> Option<PathBuf> {
    let home = std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME"));
    home.map(PathBuf::from)
}

fn gradle_home() -> Option<PathBuf> {
    let set = std::env::var_os("GRADLE_USER_HOME").map(PathBuf::from);
    set.or_else(|| home().map(|found| found.join(".gradle")))
}

/// The Kotlin version `host/build.gradle.kts` applies, which is the one place that says it.
fn host_version() -> Result<String, String> {
    let manifest = Path::new(env!("CARGO_MANIFEST_DIR"));
    let script = manifest.join("../../../host/build.gradle.kts");
    let text = std::fs::read_to_string(&script).map_err(|why| format!("{script:?}: {why}"))?;
    let (_, rest) = text
        .split_once("kotlin(\"jvm\") version \"")
        .ok_or("host/build.gradle.kts names no Kotlin version")?;
    let (version, _) = rest.split_once('"').ok_or("an unclosed Kotlin version")?;
    Ok(version.to_owned())
}

/// A jar of the Gradle cache: the wanted version, or the newest the cache has.
fn cached_jar(gradle: &Path, group: &str, artifact: &str, wanted: &str) -> Result<PathBuf, String> {
    let versions = gradle
        .join("caches/modules-2/files-2.1")
        .join(group)
        .join(artifact);
    let mut found: Vec<PathBuf> = std::fs::read_dir(&versions)
        .map_err(|why| format!("{versions:?}: {why}; build the host once so Gradle caches it"))?
        .flatten()
        .map(|entry| entry.path())
        .collect();
    found.sort();
    let version = found
        .iter()
        .find(|path| path.file_name().is_some_and(|name| name == wanted))
        .or(found.last())
        .ok_or_else(|| format!("{versions:?} has no version"))?;
    let jar_name = format!(
        "{artifact}-{}.jar",
        version
            .file_name()
            .and_then(|name| name.to_str())
            .unwrap_or_default()
    );
    for hash in std::fs::read_dir(version)
        .map_err(|why| why.to_string())?
        .flatten()
    {
        let jar = hash.path().join(&jar_name);
        if jar.exists() {
            return Ok(jar);
        }
    }
    Err(format!("{version:?} holds no {jar_name}"))
}

fn java() -> PathBuf {
    let program = if cfg!(windows) { "java.exe" } else { "java" };
    let from_home = std::env::var_os("JAVA_HOME").map(|folder| PathBuf::from(folder).join("bin"));
    let from_gradle = gradle_home().and_then(|gradle| {
        let jdks = std::fs::read_dir(gradle.join("jdks")).ok()?;
        jdks.flatten().map(|jdk| jdk.path().join("bin")).next()
    });
    from_home
        .into_iter()
        .chain(from_gradle)
        .map(|bin| bin.join(program))
        .find(|java| java.exists())
        .unwrap_or_else(|| PathBuf::from(program))
}

fn read_classes(root: &Path, folder: &Path, entries: &mut Entries) -> std::io::Result<()> {
    for entry in std::fs::read_dir(folder)?.flatten() {
        let path = entry.path();
        if path.is_dir() {
            read_classes(root, &path, entries)?;
            continue;
        }
        let name = path.strip_prefix(root).unwrap_or(&path);
        let name = name.to_string_lossy().replace('\\', "/");
        if class_name(&name).is_some() {
            entries.insert(name, std::fs::read(&path)?);
        }
    }
    Ok(())
}

impl Kotlinc {
    /// The compiler the host builds with, or why it cannot be found.
    pub(super) fn find() -> Result<Self, String> {
        let version = host_version()?;
        let gradle = gradle_home().ok_or("no home folder")?;
        let jar = |group: &str, artifact: &str| cached_jar(&gradle, group, artifact, &version);
        let jars = COMPILER_JARS
            .iter()
            .map(|(group, artifact)| jar(group, artifact))
            .collect::<Result<Vec<_>, _>>()?;
        let stdlib = jar("org.jetbrains.kotlin", "kotlin-stdlib")?;
        let reflect = jar("org.jetbrains.kotlin", "kotlin-reflect")?;
        let compiler = std::env::join_paths(jars.iter().chain([&stdlib, &reflect]))
            .map_err(|why| why.to_string())?;
        let cache = std::env::temp_dir().join("intellij-svelte-hotswap-corpus");
        Ok(Self {
            java: java(),
            compiler,
            stdlib,
            cache,
            version,
        })
    }

    /// The classes of `sources`, compiled against the classes of `against`. A build is kept by
    /// what was compiled, so a second run compiles nothing.
    pub(super) fn compile(&self, sources: &[Source], against: &Entries) -> Result<Entries, String> {
        let mut hasher = DefaultHasher::new();
        (&self.version, sources, against.keys().collect::<Vec<_>>()).hash(&mut hasher);
        let folder = self.cache.join(format!("{:016x}", hasher.finish()));
        let out = folder.join("classes");
        let mut entries = Entries::new();
        if out.exists() {
            read_classes(&out, &out, &mut entries).map_err(|why| why.to_string())?;
            return Ok(entries);
        }
        let (src, libraries) = (folder.join("src"), folder.join("libraries"));
        for (name, text) in sources {
            std::fs::create_dir_all(&src).map_err(|why| why.to_string())?;
            std::fs::write(src.join(name), text).map_err(|why| why.to_string())?;
        }
        std::fs::create_dir_all(&libraries).map_err(|why| why.to_string())?;
        for (entry, bytes) in against {
            let target = libraries.join(entry);
            let parent = target.parent().ok_or("a class without a folder")?;
            std::fs::create_dir_all(parent).map_err(|why| why.to_string())?;
            std::fs::write(&target, bytes).map_err(|why| why.to_string())?;
        }
        let classpath = std::env::join_paths([self.stdlib.as_path(), libraries.as_path()])
            .map_err(|why| why.to_string())?;
        let ran = Command::new(&self.java)
            .arg("-cp")
            .arg(&self.compiler)
            .arg(COMPILER_MAIN)
            .args(COMPILER_FLAGS)
            .arg("-no-stdlib")
            .arg("-cp")
            .arg(classpath)
            .arg("-d")
            .arg(&out)
            .arg(&src)
            .output()
            .map_err(|why| format!("{:?}: {why}", self.java))?;
        if !ran.status.success() {
            let _ = std::fs::remove_dir_all(&folder);
            let said = String::from_utf8_lossy(&ran.stderr);
            return Err(format!("the sources do not compile:\n{said}"));
        }
        read_classes(&out, &out, &mut entries).map_err(|why| why.to_string())?;
        Ok(entries)
    }
}
