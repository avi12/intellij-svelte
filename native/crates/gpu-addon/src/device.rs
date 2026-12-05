//! One device and everything made on it.

use std::cell::{Ref, RefCell, RefMut};
use std::collections::HashMap;
use std::sync::{Arc, Mutex, PoisonError};

use napi_derive::napi;
use serde_json::json;

use crate::error::{GpuError, GpuResult};
use crate::present::Presenter;
use crate::table::Table;

mod canvas;
mod data;
mod resources;
pub mod tasks;

type Messages = Arc<Mutex<Vec<(&'static str, String)>>>;

fn push(messages: &Messages, kind: &'static str, message: String) {
    messages
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .push((kind, message));
}

fn error_parts(error: &wgpu::Error) -> (&'static str, String) {
    let kind = match error {
        wgpu::Error::OutOfMemory { .. } => "out-of-memory",
        wgpu::Error::Validation { .. } => "validation",
        wgpu::Error::Internal { .. } => "internal",
    };
    (kind, error.to_string())
}

struct Open {
    device: wgpu::Device,
    queue: wgpu::Queue,
    table: Table,
    scopes: Vec<wgpu::ErrorScopeGuard>,
    canvases: HashMap<u32, Arc<Mutex<Presenter>>>,
}

/// A device, its queue and its resources.
///
/// Every method takes `&self`: while a promise of one is pending, napi keeps the object borrowed,
/// so a `&mut self` method would throw.
#[napi]
pub struct GpuDevice {
    open: RefCell<Option<Open>>,
    messages: Messages,
}

impl GpuDevice {
    pub(crate) fn new(device: wgpu::Device, queue: wgpu::Queue) -> Self {
        let messages = Messages::default();
        let uncaptured = Arc::clone(&messages);
        // Without a handler wgpu panics on a validation error, which would end the plugin's process
        device.on_uncaptured_error(Arc::new(move |error: wgpu::Error| {
            let (kind, message) = error_parts(&error);
            push(&uncaptured, kind, message);
        }));
        let lost = Arc::clone(&messages);
        device.set_device_lost_callback(move |reason, message| {
            let is_unasked = reason == wgpu::DeviceLostReason::Unknown;
            if is_unasked {
                push(&lost, "lost", message);
            }
        });
        Self {
            open: RefCell::new(Some(Open {
                device,
                queue,
                table: Table::default(),
                scopes: Vec::new(),
                canvases: HashMap::new(),
            })),
            messages,
        }
    }

    fn open(&self) -> GpuResult<Ref<'_, Open>> {
        Ref::filter_map(self.open.borrow(), Option::as_ref).map_err(|_| GpuError::Destroyed)
    }

    fn open_mut(&self) -> GpuResult<RefMut<'_, Open>> {
        RefMut::filter_map(self.open.borrow_mut(), Option::as_mut).map_err(|_| GpuError::Destroyed)
    }
}

#[napi]
impl GpuDevice {
    /// The features and limits of the device, as JSON.
    #[napi]
    pub fn describe(&self) -> napi::Result<String> {
        let open = self.open()?;
        Ok(json!({
            "features": crate::adapter::feature_names(open.device.features()),
            "limits": serde_json::to_value(open.device.limits()).map_err(GpuError::from)?,
        })
        .to_string())
    }

    /// The web's `pushErrorScope`: 0 validation, 1 out of memory, 2 internal.
    #[napi]
    pub fn push_error_scope(&self, filter: u32) -> napi::Result<()> {
        let mut open = self.open_mut()?;
        let filter = match filter {
            0 => wgpu::ErrorFilter::Validation,
            1 => wgpu::ErrorFilter::OutOfMemory,
            _ => wgpu::ErrorFilter::Internal,
        };
        let scope = open.device.push_error_scope(filter);
        open.scopes.push(scope);
        Ok(())
    }

    /// The web's `popErrorScope`: the error as `[kind, message]` JSON, or `null`.
    #[napi]
    pub fn pop_error_scope(&self) -> napi::Result<String> {
        let scope = self
            .open_mut()?
            .scopes
            .pop()
            .ok_or_else(|| GpuError::operation("no error scope was pushed"))?;
        let error = pollster::block_on(scope.pop());
        Ok(json!(error.as_ref().map(error_parts)).to_string())
    }

    /// The errors nothing caught since the last call, as `[kind, message]` JSON.
    #[napi]
    pub fn take_errors(&self) -> String {
        let mut messages = self.messages.lock().unwrap_or_else(PoisonError::into_inner);
        json!(std::mem::take(&mut *messages)).to_string()
    }

    /// The web's `destroy`: the device and everything on it.
    #[napi]
    pub fn destroy(&self) {
        if let Some(mut open) = self.open.borrow_mut().take() {
            // A scope guard pops itself on drop, last pushed first
            while open.scopes.pop().is_some() {}
            open.table.clear();
            open.canvases.clear();
            open.device.destroy();
        }
    }
}
