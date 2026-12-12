//! The classes of a jar, read once and digested in parallel: a built jar keeps its bytes for the
//! classes it defines or redefines, the running one only their digests.

use std::collections::HashMap;
use std::fs;
use std::io::{self, Cursor, Read};
use std::path::{Path, PathBuf};

use rayon::prelude::*;
use sha1::{Digest as _, Sha1};
use zip::ZipArchive;

/// The entry of the plugin's jar that lists its libraries, one path a line (`host/gradle/hot-listing.gradle.kts`).
const LIBRARIES_ENTRY: &str = "intellij-svelte-libraries.txt";
const CLASS_SUFFIX: &str = ".class";

/// What tells two versions of a class apart.
pub(crate) type Digest = [u8; 20];

/// A class of a built jar.
pub(crate) struct Class {
    pub(crate) bytes: Vec<u8>,
    pub(crate) digest: Digest,
}

/// The classes the JVM runs, by internal name (`a/b/C`).
pub(crate) type Running = HashMap<String, Digest>;

/// A rebuilt jar: its classes by internal name, and the libraries it lists.
pub(crate) struct Built {
    pub(crate) classes: HashMap<String, Class>,
    pub(crate) libraries: Vec<PathBuf>,
}

impl Built {
    /// What runs once this build has swapped in.
    pub(crate) fn digests(&self) -> Running {
        self.classes
            .iter()
            .map(|(name, class)| (name.clone(), class.digest))
            .collect()
    }
}

fn invalid(error: zip::result::ZipError) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, error)
}

/// Reads a jar's classes, each worker on its own view of the one read of the file.
pub(crate) fn read(jar: &Path) -> io::Result<Built> {
    let bytes = fs::read(jar)?;
    let archive = ZipArchive::new(Cursor::new(bytes.as_slice())).map_err(invalid)?;
    let count = archive.len();
    let libraries = listed_libraries(&mut archive.clone())?;
    let classes = (0..count)
        .into_par_iter()
        .map_init(|| archive.clone(), class_at)
        .filter_map(Result::transpose)
        .collect::<io::Result<HashMap<_, _>>>()?;
    Ok(Built { classes, libraries })
}

fn class_at(
    archive: &mut ZipArchive<Cursor<&[u8]>>,
    index: usize,
) -> io::Result<Option<(String, Class)>> {
    let mut entry = archive.by_index(index).map_err(invalid)?;
    let Some(name) = entry
        .name()
        .ok()
        .and_then(|name| name.strip_suffix(CLASS_SUFFIX).map(str::to_owned))
    else {
        return Ok(None);
    };
    let mut bytes = Vec::with_capacity(usize::try_from(entry.size()).unwrap_or(0));
    entry.read_to_end(&mut bytes)?;
    let digest = Sha1::digest(&bytes).into();
    Ok(Some((name, Class { bytes, digest })))
}

/// The libraries a development build lists: the plugin's class loader was made with those of the
/// build the IDE loaded, so one a later build depends on is added before a class that uses it.
fn listed_libraries(archive: &mut ZipArchive<Cursor<&[u8]>>) -> io::Result<Vec<PathBuf>> {
    let Ok(mut entry) = archive.by_name(LIBRARIES_ENTRY) else {
        return Ok(Vec::new());
    };
    let mut text = String::new();
    entry.read_to_string(&mut text)?;
    Ok(text
        .lines()
        .filter(|line| !line.trim().is_empty())
        .map(PathBuf::from)
        .collect())
}

/// The digests of a jar's classes, for the jar the IDE loaded.
pub(crate) fn running(jar: &Path) -> io::Result<Running> {
    read(jar).map(|built| built.digests())
}

#[cfg(test)]
pub(crate) mod tests {
    use std::io::Write;

    use zip::write::SimpleFileOptions;
    use zip::ZipWriter;

    use super::*;

    /// Writes a jar of named entries.
    pub(crate) fn write_jar(jar: &Path, entries: &[(&str, &[u8])]) -> io::Result<()> {
        let mut writer = ZipWriter::new(fs::File::create(jar)?);
        for (name, bytes) in entries {
            writer.start_file(*name, SimpleFileOptions::default())?;
            writer.write_all(bytes)?;
        }
        writer.finish()?;
        Ok(())
    }

    #[test]
    fn a_jar_gives_its_classes_and_libraries() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let jar = folder.path().join("next.jar");
        write_jar(
            &jar,
            &[
                ("a/B.class", b"one"),
                ("a/C.class", b"two"),
                ("META-INF/MANIFEST.MF", b""),
                (LIBRARIES_ENTRY, b"/cache/one.jar\n\n/cache/two.jar\n"),
            ],
        )?;
        let built = read(&jar)?;
        assert_eq!(built.classes.len(), 2);
        assert_eq!(built.classes["a/B"].bytes, b"one");
        assert_ne!(built.classes["a/B"].digest, built.classes["a/C"].digest);
        assert_eq!(
            built.libraries,
            vec![
                PathBuf::from("/cache/one.jar"),
                PathBuf::from("/cache/two.jar")
            ]
        );
        assert_eq!(running(&jar)?["a/C"], built.classes["a/C"].digest);
        Ok(())
    }
}
