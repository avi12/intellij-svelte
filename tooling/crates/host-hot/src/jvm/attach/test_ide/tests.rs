use std::fs::{self, File};
use std::thread;
use std::time::Duration;

use crate::jvm::attach::test_ide::*;

const TIMEOUT: Duration = Duration::from_secs(5);

#[test]
fn the_ides_lock_says_it_runs() -> std::io::Result<()> {
    let folder = tempfile::tempdir()?;
    assert!(!is_running(folder.path()));
    let lock = File::create(folder.path().join(IDE_LOCK))?;
    lock.lock()?;
    assert!(is_running(folder.path()));
    Ok(())
}

#[test]
fn a_guest_asks_the_ide_and_hears_why_it_was_not_loaded() -> std::io::Result<()> {
    let folder = tempfile::tempdir()?;
    let exchange = folder.path().join("exchange");
    fs::create_dir_all(&exchange)?;
    let guest = Guest {
        name: "plugin",
        exchange: &exchange,
        plugin_folder: folder.path(),
        project: None,
    };
    let host = exchange.clone();
    let ide = thread::spawn(move || {
        thread::sleep(ANSWER_POLL);
        fs::write(host.join(ANSWER_FILE), "no such dependency")
    });
    let refused = join(folder.path(), &guest, TIMEOUT);
    ide.join()
        .map_err(|_| std::io::Error::other("the thread panicked"))??;
    assert!(refused.is_err_and(|error| error.to_string().contains("no such dependency")));
    let asked = fs::read_to_string(folder.path().join(GUESTS).join("plugin"))?;
    assert_eq!(asked.lines().next(), exchange.to_str());
    Ok(())
}
