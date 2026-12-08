//! Whether the developer's IDE runs, found without starting any process.

use std::fs::{File, TryLockError};
use std::path::Path;
use std::time::Duration;

use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};

const ALIVE_WITHIN: Duration = Duration::from_secs(5);
const ALIVE_FILE: &str = "alive";
/// Held by the hot-swap agent's JVM until it exits (`host/src/hotswap`).
const OWNER_LOCK: &str = "owner.lock";

/// Whether an agent watches the folder right now, which one file's time tells.
pub(crate) fn is_agent_alive(exchange: &Path) -> bool {
    std::fs::metadata(exchange.join(ALIVE_FILE))
        .and_then(|found| found.modified())
        .is_ok_and(|touched| touched.elapsed().is_ok_and(|since| since < ALIVE_WITHIN))
}

pub(crate) fn is_lock_held(exchange: &Path) -> bool {
    is_held(&exchange.join(OWNER_LOCK))
}

/// Whether another process holds the lock of a file.
pub(crate) fn is_held(lock: &Path) -> bool {
    let Ok(file) = File::options().write(true).open(lock) else {
        return false;
    };
    // A lock taken here is given back as the file closes; the agent waits out that moment
    matches!(file.try_lock(), Err(TryLockError::WouldBlock))
}

/// Whether a process runs from the IDE's `bin` folder, read from this process; for an IDE that
/// runs no agent.
fn has_process(ide_home: &Path) -> bool {
    let bin = ide_home.join("bin").to_string_lossy().to_lowercase();
    // Where processes cannot be listed, the IDE is taken to run: its jar is then left alone
    let Ok(mut system) = System::new() else {
        return true;
    };
    let wanted = ProcessRefreshKind::nothing()
        .with_exe(UpdateKind::Always)
        .without_tasks();
    system.refresh_processes_specifics(ProcessesToUpdate::All, true, wanted);
    system.processes().values().any(|process| {
        process
            .exe()
            .is_some_and(|exe| exe.to_string_lossy().to_lowercase().starts_with(&bin))
    })
}

pub(crate) fn is_ide_running(exchange: &Path, ide_home: &Path) -> bool {
    is_agent_alive(exchange) || is_lock_held(exchange) || has_process(ide_home)
}

#[cfg(test)]
mod tests {
    use std::fs::File;

    use crate::jvm::attach::ide::*;

    #[test]
    fn the_agents_lock_and_heartbeat_say_the_ide_runs() -> std::io::Result<()> {
        let folder = tempfile::tempdir()?;
        assert!(!is_agent_alive(folder.path()));
        assert!(!is_lock_held(folder.path()));
        let owner = File::create(folder.path().join(OWNER_LOCK))?;
        assert!(!is_lock_held(folder.path()));
        owner.lock()?;
        assert!(is_lock_held(folder.path()));
        std::fs::write(folder.path().join(ALIVE_FILE), "1")?;
        assert!(is_agent_alive(folder.path()));
        Ok(())
    }
}
