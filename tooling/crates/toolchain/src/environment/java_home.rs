//! The Java that the host's Gradle runs on.

use std::fs;
use std::io::ErrorKind;

use serde::Deserialize;

use crate::error::{from_json, to_json, Error, Result};
use crate::javascript::path::join;

/// The oldest Java that the host's Gradle runs on.
const OLDEST_GRADLE_JAVA: u32 = 17;
const VERSION_LINE: &str = "JAVA_VERSION=\"";
/// Where an IDE keeps the Java it ships (`JetBrains` Runtime): beside its `bin` on Windows and
/// Linux, in the bundle on macOS.
const BUNDLED_JAVA_FOLDERS: [&[&str]; 2] = [&["jbr"], &["Contents", "jbr", "Contents", "Home"]];

/// The major release of the Java installed in `home`, read from its `release` file; `None` when
/// the folder holds no Java.
fn java_release(home: &str) -> Result<Option<u32>> {
    let file = join(&[home, "release"]);
    let bytes = match fs::read(&file) {
        Ok(bytes) => bytes,
        Err(error) if matches!(error.kind(), ErrorKind::NotFound | ErrorKind::NotADirectory) => {
            return Ok(None);
        }
        Err(error) => return Err(Error::Build(format!("cannot read {file}: {error}"))),
    };
    let text = String::from_utf8_lossy(&bytes);
    let version = text.split(['\n', '\r']).find_map(|line| {
        let rest = line.strip_prefix(VERSION_LINE)?;
        let end = rest
            .find(|character: char| !character.is_ascii_digit())
            .unwrap_or(rest.len());
        rest.get(..end).filter(|digits| !digits.is_empty())
    });
    Ok(version.and_then(|digits| digits.parse().ok()))
}

fn runs_gradle(home: &str) -> Result<bool> {
    Ok(java_release(home)?.is_some_and(|release| release >= OLDEST_GRADLE_JAVA))
}

/// The Java the IDE ships when Gradle runs on it, else `None`, which leaves the environment as it
/// is. One Java for every build of an IDE means one Gradle daemon (a
/// daemon serves one Java), however the shell that started the build sets `JAVA_HOME`.
pub fn gradle_java_home(ide_home: Option<&str>) -> Result<Option<String>> {
    let Some(ide) = ide_home else {
        return Ok(None);
    };
    for parts in BUNDLED_JAVA_FOLDERS {
        let folder = join(&[&[ide], parts].concat());
        if runs_gradle(&folder)? {
            return Ok(Some(folder));
        }
    }
    Ok(None)
}

/// A Java's folder (a JSON string) to its major release, or `null`.
pub fn java_release_json(input: &str) -> Result<String> {
    let home: String = from_json(input)?;
    to_json(&java_release(&home)?)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Request {
    ide_home: Option<String>,
}

/// `{ ideHome? }` to the folder to set as `JAVA_HOME`, or `null`.
pub fn gradle_java_home_json(input: &str) -> Result<String> {
    let Request { ide_home } = from_json(input)?;
    to_json(&gradle_java_home(ide_home.as_deref())?)
}

#[cfg(test)]
mod tests {
    use std::fs;

    use crate::environment::java_home::{gradle_java_home, java_release};
    use crate::javascript::path::join;

    fn install_java(home: &str, release: &str) {
        fs::create_dir_all(home).unwrap();
        let text = format!("IMPLEMENTOR=\"JetBrains s.r.o.\"\nJAVA_VERSION=\"{release}\"\n");
        fs::write(join(&[home, "release"]), text).unwrap();
    }

    #[test]
    fn a_javas_release_is_read_from_its_release_file() {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().to_str().unwrap();
        let jdk = join(&[root, "jdk"]);
        install_java(&jdk, "25.0.4.1");
        assert_eq!(java_release(&jdk).unwrap(), Some(25));
        assert_eq!(java_release(&join(&[root, "empty"])).unwrap(), None);
    }

    #[test]
    fn gradle_runs_on_the_ides_java_whatever_java_home_is() {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().to_str().unwrap();
        let ide = join(&[root, "WebStorm"]);
        let bundled = join(&[&ide, "jbr"]);
        install_java(&bundled, "25.0.4");

        assert_eq!(gradle_java_home(Some(&ide)).unwrap(), Some(bundled));
        assert_eq!(gradle_java_home(None).unwrap(), None);
        let without_java = join(&[root, "NoJava"]);
        assert_eq!(gradle_java_home(Some(&without_java)).unwrap(), None);
    }

    #[test]
    fn a_macos_ides_java_is_found_inside_its_bundle() {
        let folder = tempfile::tempdir().unwrap();
        let ide = join(&[folder.path().to_str().unwrap(), "WebStorm.app"]);
        let bundled = join(&[&ide, "Contents", "jbr", "Contents", "Home"]);
        install_java(&bundled, "21.0.9");
        assert_eq!(gradle_java_home(Some(&ide)).unwrap(), Some(bundled));
    }
}
