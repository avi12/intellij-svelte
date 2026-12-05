//! What waits for the GPU, off the JavaScript thread.

use std::ops::Range;
use std::sync::{Arc, Mutex, PoisonError};

use napi::{Env, Result, Task};

use crate::error::GpuError;
use crate::present::Presenter;

fn wait(device: &wgpu::Device) -> Result<()> {
    device
        .poll(wgpu::PollType::wait_indefinitely())
        .map_err(GpuError::operation)?;
    Ok(())
}

/// A buffer on its way to being mapped.
pub struct MapBuffer {
    device: wgpu::Device,
    outcome: Arc<Mutex<Option<bool>>>,
}

impl MapBuffer {
    pub(super) fn start(
        device: &wgpu::Device,
        buffer: &wgpu::Buffer,
        is_write: bool,
        range: Range<u64>,
    ) -> Self {
        let outcome = Arc::new(Mutex::new(None));
        let done = Arc::clone(&outcome);
        let mode = if is_write {
            wgpu::MapMode::Write
        } else {
            wgpu::MapMode::Read
        };
        buffer.map_async(mode, range, move |result| {
            *done.lock().unwrap_or_else(PoisonError::into_inner) = Some(result.is_ok());
        });
        Self {
            device: device.clone(),
            outcome,
        }
    }
}

impl Task for MapBuffer {
    type Output = ();
    type JsValue = ();

    fn compute(&mut self) -> Result<()> {
        wait(&self.device)?;
        let outcome = *self.outcome.lock().unwrap_or_else(PoisonError::into_inner);
        let is_mapped = outcome == Some(true);
        if is_mapped {
            return Ok(());
        }

        Err(GpuError::operation("the buffer could not be mapped").into())
    }

    fn resolve(&mut self, _: Env, (): ()) -> Result<()> {
        Ok(())
    }
}

/// Everything submitted so far, on its way to being done.
pub struct WorkDone(pub(super) wgpu::Device);

impl Task for WorkDone {
    type Output = ();
    type JsValue = ();

    fn compute(&mut self) -> Result<()> {
        wait(&self.0)
    }

    fn resolve(&mut self, _: Env, (): ()) -> Result<()> {
        Ok(())
    }
}

/// A frame on its way into its canvas's file.
pub struct Present {
    pub(super) device: wgpu::Device,
    pub(super) presenter: Arc<Mutex<Presenter>>,
    pub(super) is_rgba: bool,
}

impl Task for Present {
    type Output = Option<u32>;
    type JsValue = Option<u32>;

    fn compute(&mut self) -> Result<Option<u32>> {
        let mut presenter = self
            .presenter
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        Ok(presenter.write(&self.device, self.is_rgba)?)
    }

    fn resolve(&mut self, _: Env, half: Option<u32>) -> Result<Option<u32>> {
        Ok(half)
    }
}
