//! Work off the JavaScript thread: one-off calls that settle a promise, and the thread that reads
//! an open device until it is stopped.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread::{self, JoinHandle};

use napi::bindgen_prelude::{Function, Object, ToNapiValue, Uint8Array};
use napi::threadsafe_function::{ThreadsafeFunction, ThreadsafeFunctionCallMode};
use napi::{Env, JsValue, Result, Status};
use napi_derive::napi;

use crate::error::ErrorName;

/// What an open device tells JavaScript: bytes it sent, or why it stopped.
#[napi(object)]
pub struct DeviceData {
    /// What was read.
    pub data: Option<Uint8Array>,
    /// Why nothing more will be read.
    pub error: Option<String>,
}

pub(crate) type Listener = ThreadsafeFunction<DeviceData, (), DeviceData, Status, false>;

pub(crate) fn listener(callback: &Function<'_, DeviceData, ()>) -> Result<Listener> {
    callback.build_threadsafe_function().build()
}

/// Runs `work` on its own thread and answers a promise of what it returns.
pub(crate) fn run<T: ToNapiValue + Send + 'static>(
    env: Env,
    work: impl FnOnce() -> Result<T> + Send + 'static,
) -> Result<Object<'static>> {
    let (deferred, promise) = env.create_deferred()?;
    thread::Builder::new()
        .spawn(move || match work() {
            Ok(value) => deferred.resolve(move |_| Ok(value)),
            Err(error) => deferred.reject(error),
        })
        .map_err(|error| ErrorName::Network.error(error))?;
    let value = promise.value();
    Ok(Object::from_raw(value.env, value.value))
}

/// The thread that reads a device. `step` reads once, waiting only a moment, and answers the bytes
/// it got, none, or why the device is gone.
pub(crate) struct Reader {
    stopped: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
}

impl Reader {
    pub(crate) fn start(
        listener: Listener,
        mut step: impl FnMut() -> std::result::Result<Option<Vec<u8>>, String> + Send + 'static,
    ) -> Result<Self> {
        let stopped = Arc::new(AtomicBool::new(false));
        let is_stopped = Arc::clone(&stopped);
        let send = move |data: Option<Vec<u8>>, error: Option<String>| {
            let event = DeviceData {
                data: data.map(Uint8Array::from),
                error,
            };
            listener.call(event, ThreadsafeFunctionCallMode::NonBlocking);
        };
        let thread = thread::Builder::new()
            .spawn(move || {
                while !is_stopped.load(Ordering::Acquire) {
                    match step() {
                        Ok(Some(data)) => send(Some(data), None),
                        Ok(None) => {}
                        Err(error) => {
                            send(None, Some(error));
                            return;
                        }
                    }
                }
            })
            .map_err(|error| ErrorName::Network.error(error))?;
        Ok(Self {
            stopped,
            thread: Some(thread),
        })
    }

    /// Stops the thread and waits for it, which releases what `step` owns.
    pub(crate) fn stop(&mut self) {
        self.stopped.store(true, Ordering::Release);
        if let Some(thread) = self.thread.take() {
            // A thread that panicked has dropped what it owned already
            drop(thread.join());
        }
    }
}

impl Drop for Reader {
    fn drop(&mut self) {
        self.stop();
    }
}
