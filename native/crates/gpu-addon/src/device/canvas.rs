//! Showing textures on canvases.

use std::path::PathBuf;
use std::sync::{Arc, Mutex, PoisonError};

use napi::bindgen_prelude::AsyncTask;
use napi::Result;
use napi_derive::napi;

use crate::device::tasks::Present;
use crate::device::GpuDevice;
use crate::present::Presenter;

#[napi]
impl GpuDevice {
    /// Shows a texture on a canvas through the file at `path`: answers the half of the file the
    /// frame was written to, or nothing when the picture did not change.
    #[napi]
    pub fn present(
        &self,
        canvas: u32,
        texture: u32,
        path: String,
        is_rgba: bool,
    ) -> Result<AsyncTask<Present>> {
        let mut guard = self.open_mut()?;
        let open = &mut *guard;
        let found = open.table.texture(texture)?;
        let (width, height) = (found.width(), found.height());
        let path = PathBuf::from(path);
        let known = open.canvases.get(&canvas).filter(|presenter| {
            presenter
                .lock()
                .unwrap_or_else(PoisonError::into_inner)
                .fits(&path, width, height)
        });
        let presenter = if let Some(presenter) = known {
            Arc::clone(presenter)
        } else {
            open.canvases.remove(&canvas);
            let made = Presenter::new(&open.device, path, width, height)?;
            let made = Arc::new(Mutex::new(made));
            open.canvases.insert(canvas, Arc::clone(&made));
            made
        };
        presenter
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .copy(&open.device, &open.queue, found);
        Ok(AsyncTask::new(Present {
            device: open.device.clone(),
            presenter,
            is_rgba,
        }))
    }

    /// Forgets a canvas and deletes its file.
    #[napi]
    pub fn close_canvas(&self, canvas: u32) {
        if let Some(open) = self.open.borrow_mut().as_mut() {
            open.canvases.remove(&canvas);
        }
    }
}
