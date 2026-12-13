//! A bounded cache of thumbnails: oldest use out first, by count and by bytes.

use std::collections::{HashMap, VecDeque};
use std::path::PathBuf;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::SystemTime;

use crate::previews::Preview;

/// The most thumbnails kept.
pub(crate) const MAX_ENTRIES: usize = 128;
/// The most bytes of PNG kept (16 MiB).
const MAX_BYTES: usize = 16 * 1024 * 1024;

/// What makes two requests the same picture: the file as it is now, and which picture of it.
#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub(crate) struct Key {
    pub(crate) path: PathBuf,
    pub(crate) modified: Option<SystemTime>,
    pub(crate) bytes: u64,
    pub(crate) at_millis: u64,
    pub(crate) edge: u32,
}

#[derive(Default)]
struct Inner {
    entries: HashMap<Key, Arc<Preview>>,
    order: VecDeque<Key>,
    bytes: usize,
}

/// The shared cache; a lock is held for a lookup or an insert, never a decode.
#[derive(Default)]
pub(crate) struct Cache {
    inner: Mutex<Inner>,
}

impl Cache {
    fn lock(&self) -> MutexGuard<'_, Inner> {
        self.inner.lock().unwrap_or_else(PoisonError::into_inner)
    }

    pub(crate) fn get(&self, key: &Key) -> Option<Arc<Preview>> {
        let mut inner = self.lock();
        let found = inner.entries.get(key).cloned()?;
        inner.order.retain(|other| other != key);
        inner.order.push_back(key.clone());
        Some(found)
    }

    pub(crate) fn insert(&self, key: Key, preview: Arc<Preview>) {
        let mut inner = self.lock();
        if let Some(old) = inner.entries.remove(&key) {
            inner.bytes = inner.bytes.saturating_sub(old.png.len());
            inner.order.retain(|other| other != &key);
        }
        inner.bytes += preview.png.len();
        inner.order.push_back(key.clone());
        inner.entries.insert(key, preview);
        loop {
            let is_over = inner.entries.len() > MAX_ENTRIES || inner.bytes > MAX_BYTES;
            if !is_over {
                break;
            }
            let Some(oldest) = inner.order.pop_front() else {
                break;
            };
            if let Some(gone) = inner.entries.remove(&oldest) {
                inner.bytes = inner.bytes.saturating_sub(gone.png.len());
            }
        }
    }

    #[cfg(test)]
    pub(crate) fn len(&self) -> usize {
        self.lock().entries.len()
    }
}
