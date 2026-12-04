//! Reads files out of the jars of an IDE, given their bytes: the first jar that holds an entry gives
//! it. Finding and reading the jars is the caller's, which keeps this free of the file system.

use std::io::{Cursor, Read as _};

use indexmap::IndexMap;
use rayon::prelude::*;
use zip::{CompressionMethod, ZipArchive};

// The bytes of one entry; empty when it is packed in a way a jar of the IDE never is.
fn unpacked(archive: &mut ZipArchive<Cursor<&[u8]>>, index: usize) -> Vec<u8> {
    let mut data = Vec::new();
    let Ok(mut entry) = archive.by_index(index) else {
        return data;
    };
    let is_readable = matches!(
        entry.compression(),
        CompressionMethod::Stored | CompressionMethod::Deflated
    );
    let is_read = is_readable && entry.read_to_end(&mut data).is_ok();
    if !is_read {
        data.clear();
    }

    data
}

// The wanted entries of one jar; bytes that are no zip hold nothing.
fn matching(jar: &[u8], is_wanted: &(impl Fn(&str) -> bool + Sync)) -> Vec<(String, String)> {
    let Ok(mut archive) = ZipArchive::new(Cursor::new(jar)) else {
        return Vec::new();
    };
    let mut found = Vec::new();
    for i_entry in 0..archive.len() {
        let Ok(entry) = archive.by_index_raw(i_entry) else {
            continue;
        };
        let name = String::from_utf8_lossy(entry.name_raw()).into_owned();
        drop(entry);
        if is_wanted(&name) {
            let text = String::from_utf8_lossy(&unpacked(&mut archive, i_entry)).into_owned();
            found.push((name, text));
        }
    }

    found
}

/// The text of every entry whose name `is_wanted`, by name, from the jars in the order given.
pub fn read_jar_entries<Jar: AsRef<[u8]> + Sync>(
    jars: &[Jar],
    is_wanted: impl Fn(&str) -> bool + Sync,
) -> IndexMap<String, String> {
    let found: Vec<Vec<(String, String)>> = jars
        .par_iter()
        .map(|jar| matching(jar.as_ref(), &is_wanted))
        .collect();
    let mut entries = IndexMap::new();
    for (name, text) in found.into_iter().flatten() {
        entries.entry(name).or_insert(text);
    }

    entries
}

#[cfg(test)]
mod tests {
    use std::io::Write as _;

    use zip::write::SimpleFileOptions;
    use zip::ZipWriter;

    use super::*;

    fn jar(entries: &[(&str, &str, CompressionMethod)]) -> Vec<u8> {
        let mut writer = ZipWriter::new(Cursor::new(Vec::new()));
        for (name, text, method) in entries {
            let options = SimpleFileOptions::default().compression_method(*method);
            writer.start_file(*name, options).unwrap();
            writer.write_all(text.as_bytes()).unwrap();
        }

        writer.finish().unwrap().into_inner()
    }

    #[test]
    fn gives_each_name_from_the_first_jar_that_holds_it() {
        let first = jar(&[("themes/a.json", "one", CompressionMethod::Stored)]);
        let second = jar(&[
            ("themes/a.json", "two", CompressionMethod::Deflated),
            ("themes/b.json", "three", CompressionMethod::Deflated),
            ("other.txt", "no", CompressionMethod::Stored),
        ]);
        let jars = [first, b"not a zip".to_vec(), second];
        let found = read_jar_entries(&jars, |name| name.starts_with("themes/"));
        let listed: Vec<(&str, &str)> = found
            .iter()
            .map(|(name, text)| (name.as_str(), text.as_str()))
            .collect();
        assert_eq!(
            listed,
            [("themes/a.json", "one"), ("themes/b.json", "three")]
        );
    }
}
