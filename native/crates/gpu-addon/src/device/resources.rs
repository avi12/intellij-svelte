//! Making and freeing what a device holds.

use napi::bindgen_prelude::Uint32Array;
use napi::Result;
use napi_derive::napi;
use serde_json::json;

use crate::commands::bundle;
use crate::create::{self, Kind};
use crate::device::GpuDevice;
use crate::error::GpuError;
use crate::table::Resource;

#[napi]
#[expect(
    clippy::needless_pass_by_value,
    reason = "a JavaScript value reaches Rust only as an owned one"
)]
impl GpuDevice {
    /// Makes a resource of a kind from its descriptor, under `id`.
    #[napi]
    pub fn create(&self, id: u32, kind: u32, descriptor: String) -> Result<()> {
        let mut guard = self.open_mut()?;
        let open = &mut *guard;
        let made = create::resource(
            &open.device,
            &open.table,
            Kind::from_number(kind)?,
            &descriptor,
        )?;
        open.table.insert(id, made);
        Ok(())
    }

    /// Records a render bundle from its stream, under `id`.
    #[napi]
    pub fn create_bundle(&self, id: u32, descriptor: String, stream: Uint32Array) -> Result<()> {
        let mut guard = self.open_mut()?;
        let open = &mut *guard;
        let web = serde_json::from_str(&descriptor).map_err(GpuError::from)?;
        let made = bundle::record(&open.device, &open.table, &web, &stream)?;
        open.table.insert(id, Resource::Bundle(made));
        Ok(())
    }

    /// Makes a view of a texture.
    #[napi]
    pub fn create_view(&self, id: u32, texture: u32, descriptor: String) -> Result<()> {
        let mut guard = self.open_mut()?;
        let open = &mut *guard;
        let made = create::view(open.table.texture(texture)?, &descriptor)?;
        open.table.insert(id, made);
        Ok(())
    }

    /// The layout a pipeline made from its shaders for one bind group.
    #[napi]
    pub fn bind_group_layout_of(
        &self,
        id: u32,
        pipeline: u32,
        index: u32,
        is_compute: bool,
    ) -> Result<()> {
        let mut guard = self.open_mut()?;
        let open = &mut *guard;
        let layout = if is_compute {
            open.table
                .compute_pipeline(pipeline)?
                .get_bind_group_layout(index)
        } else {
            open.table
                .render_pipeline(pipeline)?
                .get_bind_group_layout(index)
        };
        open.table.insert(id, Resource::BindGroupLayout(layout));
        Ok(())
    }

    /// What the compiler said of a shader module, as JSON.
    #[napi]
    pub fn compilation_messages(&self, shader: u32) -> Result<String> {
        let open = self.open()?;
        let module = open.table.shader(shader)?;
        let info = pollster::block_on(module.get_compilation_info());
        let messages: Vec<_> = info
            .messages
            .iter()
            .map(|message| {
                let location = message.location;
                json!({
                    "type": match message.message_type {
                        wgpu::CompilationMessageType::Error => "error",
                        wgpu::CompilationMessageType::Warning => "warning",
                        wgpu::CompilationMessageType::Info => "info",
                    },
                    "message": message.message,
                    "lineNum": location.map_or(0, |found| found.line_number),
                    "linePos": location.map_or(0, |found| found.line_position),
                    "offset": location.map_or(0, |found| found.offset),
                    "length": location.map_or(0, |found| found.length),
                })
            })
            .collect();
        Ok(json!(messages).to_string())
    }

    /// Frees a resource; one already gone is fine.
    #[napi]
    pub fn release(&self, id: u32) {
        if let Some(open) = self.open.borrow_mut().as_mut() {
            open.table.remove(id);
        }
    }

    /// Frees a buffer's or texture's memory now, as the web's `destroy`.
    #[napi]
    pub fn destroy_resource(&self, id: u32) {
        let removed = self
            .open
            .borrow_mut()
            .as_mut()
            .and_then(|open| open.table.remove(id));
        match removed {
            Some(Resource::Buffer(buffer)) => buffer.destroy(),
            Some(Resource::Texture(texture)) => texture.destroy(),
            _ => {}
        }
    }

    /// How many resources the device holds.
    #[napi]
    pub fn resource_count(&self) -> u32 {
        let count = self
            .open
            .borrow()
            .as_ref()
            .map_or(0, |open| open.table.len());
        u32::try_from(count).unwrap_or(u32::MAX)
    }
}
