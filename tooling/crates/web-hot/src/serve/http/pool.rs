//! The threads that answer requests: a fixed set for short requests, and a separate cap on the
//! event streams, which stay open for as long as a browser does.

use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::mpsc::{self, Sender};
use std::sync::{Arc, Mutex, PoisonError};
use std::thread;

/// The fewest threads that answer short requests.
const MIN_WORKERS: usize = 4;
/// The most: a browser opens about six connections to one server, so more threads only wait.
const MAX_WORKERS: usize = 8;
/// How many browsers may hold an event stream at once.
pub(super) const MAX_STREAMS: usize = 64;

/// A fixed set of threads that run one handler over the jobs they are sent.
pub(super) struct Pool<T> {
    jobs: Sender<T>,
}

impl<T: Send + 'static> Pool<T> {
    /// Starts `workers` threads (at least one) that each take a job at a time.
    pub(super) fn new(workers: usize, handler: impl Fn(T) + Send + Sync + 'static) -> Self {
        let (jobs, queue) = mpsc::channel::<T>();
        let queue = Arc::new(Mutex::new(queue));
        let handler = Arc::new(handler);
        for _ in 0..workers.max(1) {
            let queue = Arc::clone(&queue);
            let handler = Arc::clone(&handler);
            thread::spawn(move || loop {
                let next = queue.lock().unwrap_or_else(PoisonError::into_inner).recv();
                let Ok(job) = next else {
                    return;
                };
                handler(job);
            });
        }
        Self { jobs }
    }

    /// Queues a job for the next free thread.
    pub(super) fn submit(&self, job: T) {
        // The workers end only when this pool does
        self.jobs.send(job).ok();
    }
}

/// How many threads short requests get: one per core, between [`MIN_WORKERS`] and
/// [`MAX_WORKERS`].
pub(super) fn workers() -> usize {
    thread::available_parallelism().map_or(MIN_WORKERS, |cores| {
        cores.get().clamp(MIN_WORKERS, MAX_WORKERS)
    })
}

/// The count of open event streams, which a stream holds a place in until it is dropped.
#[derive(Debug, Default, Clone)]
pub(super) struct Streams(Arc<AtomicUsize>);

/// One open stream's place.
pub(super) struct Place(Arc<AtomicUsize>);

impl Streams {
    /// A place for one more stream, or none when [`MAX_STREAMS`] are open.
    pub(super) fn take(&self) -> Option<Place> {
        let taken = self
            .0
            .try_update(Ordering::AcqRel, Ordering::Acquire, |open| {
                (open < MAX_STREAMS).then_some(open + 1)
            })
            .is_ok();
        taken.then(|| Place(Arc::clone(&self.0)))
    }
}

impl Drop for Place {
    fn drop(&mut self) {
        self.0.fetch_sub(1, Ordering::AcqRel);
    }
}

#[cfg(test)]
mod tests {
    use std::collections::HashSet;
    use std::sync::mpsc::channel;
    use std::thread::ThreadId;

    use super::*;

    const REQUESTS: usize = 200;
    const SIZE: usize = 4;

    #[test]
    fn many_requests_run_on_a_fixed_set_of_threads() {
        let (seen, done) = channel::<ThreadId>();
        let seen = Mutex::new(seen);
        let pool = Pool::new(SIZE, move |(): ()| {
            seen.lock().unwrap().send(thread::current().id()).unwrap();
        });
        for _ in 0..REQUESTS {
            pool.submit(());
        }
        let threads: HashSet<ThreadId> = done.iter().take(REQUESTS).collect();
        assert!(threads.len() <= SIZE, "{} threads", threads.len());
    }

    #[test]
    fn short_requests_get_a_bounded_set_of_threads() {
        assert!((MIN_WORKERS..=MAX_WORKERS).contains(&workers()));
    }

    #[test]
    fn streams_beyond_the_cap_get_no_place_until_one_closes() {
        let streams = Streams::default();
        let places: Vec<Place> = (0..MAX_STREAMS).filter_map(|_| streams.take()).collect();
        assert_eq!(places.len(), MAX_STREAMS);
        assert!(streams.take().is_none());
        drop(places);
        assert!(streams.take().is_some());
    }
}
