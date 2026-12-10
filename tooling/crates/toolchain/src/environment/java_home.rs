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

/// `JAVA_HOME` when Gradle runs on it, else the Java the IDE ships; `None` leaves the environment
/// as it is.
pub fn gradle_java_home(java_home: Option<&str>, ide_home: Option<&str>) -> Result<Option<String>> {
    if let Some(current) = java_home {
        if runs_gradle(current)? {
            return Ok(None);
        }
    }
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
    java_home: Option<String>,
    ide_home: Option<String>,
}

/// `{ javaHome?, ideHome? }` to the folder to set as `JAVA_HOME`, or `null`.
pub fn gradle_java_home_json(input: &str) -> Result<String> {
    let Request {
        java_home,
        ide_home,
    } = from_json(input)?;
    to_json(&gradle_java_home(
        java_home.as_deref(),
        ide_home.as_deref(),
    )?)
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
    fn gradle_runs_on_java_home_when_new_enough_else_on_the_ides_java() {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().to_str().unwrap();
        let ide = join(&[root, "WebStorm"]);
        let bundled = join(&[&ide, "jbr"]);
        let modern = join(&[root, "jdk-21"]);
        let old = join(&[root, "jdk-11"]);
        install_java(&bundled, "25.0.4");
        install_java(&modern, "21.0.9");
        install_java(&old, "11.0.33");
        let chosen = |java: Option<&str>, home: Option<&str>| gradle_java_home(java, home).unwrap();

        assert_eq!(chosen(Some(&modern), Some(&ide)), None);
        assert_eq!(chosen(Some(&old), Some(&ide)), Some(bundled.clone()));
        assert_eq!(chosen(None, Some(&ide)), Some(bundled));
        assert_eq!(chosen(Some(&old), None), None);
    }

    #[test]
    fn a_macos_ides_java_is_found_inside_its_bundle() {
        let folder = tempfile::tempdir().unwrap();
        let ide = join(&[folder.path().to_str().unwrap(), "WebStorm.app"]);
        let bundled = join(&[&ide, "Contents", "jbr", "Contents", "Home"]);
        install_java(&bundled, "21.0.9");
        assert_eq!(gradle_java_home(None, Some(&ide)).unwrap(), Some(bundled));
    }
}
