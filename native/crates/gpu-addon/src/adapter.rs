//! Finding a GPU and opening a device on it, off the JavaScript thread.

use std::sync::OnceLock;

use napi::bindgen_prelude::AsyncTask;
use napi::{Env, Result, Task};
use napi_derive::napi;
use serde_json::{json, Value};

use crate::descriptors as web;
use crate::device::GpuDevice;
use crate::error::{GpuError, GpuResult};

fn instance() -> &'static wgpu::Instance {
    static INSTANCE: OnceLock<wgpu::Instance> = OnceLock::new();
    INSTANCE.get_or_init(|| {
        let mut descriptor = wgpu::InstanceDescriptor::new_without_display_handle();
        // The web's timestamps are nanoseconds; without this they are the GPU's own ticks
        descriptor.flags |= wgpu::InstanceFlags::AUTOMATIC_TIMESTAMP_NORMALIZATION;
        wgpu::Instance::new(descriptor.with_env())
    })
}

/// A GPU of the machine.
#[napi]
pub struct GpuAdapter(wgpu::Adapter);

/// Looks for an adapter.
pub struct RequestAdapter(String);

impl Task for RequestAdapter {
    type Output = Option<wgpu::Adapter>;
    type JsValue = Option<GpuAdapter>;

    fn compute(&mut self) -> Result<Self::Output> {
        let web: web::Adapter = serde_json::from_str(&self.0).map_err(GpuError::from)?;
        let options = wgpu::RequestAdapterOptions {
            power_preference: web.power_preference.unwrap_or_default(),
            force_fallback_adapter: web.should_force_fallback_adapter,
            ..wgpu::RequestAdapterOptions::default()
        };
        Ok(pollster::block_on(instance().request_adapter(&options)).ok())
    }

    fn resolve(&mut self, _: Env, output: Self::Output) -> Result<Self::JsValue> {
        Ok(output.map(GpuAdapter))
    }
}

/// The web's `requestAdapter`: nothing when the machine has no GPU to offer.
#[napi]
pub fn request_adapter(options: String) -> AsyncTask<RequestAdapter> {
    AsyncTask::new(RequestAdapter(options))
}

/// The web's names of the features, such as `float32-filterable`.
pub(crate) fn feature_names(features: wgpu::Features) -> Vec<String> {
    features
        .iter_names()
        .map(|(name, _)| name.to_ascii_lowercase().replace('_', "-"))
        .collect()
}

fn features_of(names: &[String]) -> GpuResult<wgpu::Features> {
    names.iter().try_fold(wgpu::Features::empty(), |all, name| {
        wgpu::Features::from_name(&name.to_ascii_uppercase().replace('-', "_"))
            .map(|feature| all | feature)
            .ok_or_else(|| GpuError::operation(format!("no feature {name}")))
    })
}

/// Opens a device.
pub struct RequestDevice {
    adapter: wgpu::Adapter,
    descriptor: String,
}

impl Task for RequestDevice {
    type Output = (wgpu::Device, wgpu::Queue);
    type JsValue = GpuDevice;

    fn compute(&mut self) -> Result<Self::Output> {
        let web: web::Device = serde_json::from_str(&self.descriptor).map_err(GpuError::from)?;
        let mut limits = serde_json::to_value(wgpu::Limits::default()).map_err(GpuError::from)?;
        if let Value::Object(limits) = &mut limits {
            limits.extend(web.required_limits);
        }
        let descriptor = wgpu::DeviceDescriptor {
            required_features: features_of(&web.required_features)?,
            required_limits: serde_json::from_value(limits).map_err(GpuError::from)?,
            ..wgpu::DeviceDescriptor::default()
        };
        let opened = pollster::block_on(self.adapter.request_device(&descriptor))
            .map_err(GpuError::operation)?;
        Ok(opened)
    }

    fn resolve(&mut self, _: Env, (device, queue): Self::Output) -> Result<Self::JsValue> {
        Ok(GpuDevice::new(device, queue))
    }
}

#[napi]
impl GpuAdapter {
    /// What the adapter is, can do and allows, as JSON.
    #[napi]
    pub fn describe(&self) -> Result<String> {
        let info = self.0.get_info();
        Ok(json!({
            "info": {
                "vendor": info.vendor.to_string(),
                "device": info.name,
                "description": format!("{} ({:?})", info.driver, info.backend),
                "isFallbackAdapter": info.device_type == wgpu::DeviceType::Cpu,
            },
            "features": feature_names(self.0.features()),
            "limits": serde_json::to_value(self.0.limits()).map_err(GpuError::from)?,
        })
        .to_string())
    }

    /// The web's `requestDevice`.
    #[napi]
    pub fn request_device(&self, descriptor: String) -> AsyncTask<RequestDevice> {
        AsyncTask::new(RequestDevice {
            adapter: self.0.clone(),
            descriptor,
        })
    }
}
