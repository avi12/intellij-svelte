//! Bytes in and out, and the submission of work.

use napi::bindgen_prelude::{AsyncTask, Uint32Array, Uint8Array};
use napi::Result;
use napi_derive::napi;

use crate::commands;
use crate::descriptors as web;
use crate::device::tasks::{MapBuffer, WorkDone};
use crate::device::GpuDevice;
use crate::error::GpuError;
use crate::table::range;

#[napi]
#[expect(
    clippy::needless_pass_by_value,
    reason = "a JavaScript value reaches Rust only as an owned one"
)]
impl GpuDevice {
    /// The web's `queue.writeBuffer`.
    #[napi]
    pub fn write_buffer(&self, buffer: u32, offset: u32, data: Uint8Array) -> Result<()> {
        let open = self.open()?;
        open.queue
            .write_buffer(open.table.buffer(buffer)?, u64::from(offset), &data);
        Ok(())
    }

    /// The web's `queue.writeTexture`.
    #[napi]
    pub fn write_texture(&self, descriptor: String, data: Uint8Array) -> Result<()> {
        let open = self.open()?;
        let web: web::WriteTexture = serde_json::from_str(&descriptor).map_err(GpuError::from)?;
        open.queue.write_texture(
            wgpu::TexelCopyTextureInfo {
                texture: open.table.texture(web.texture)?,
                mip_level: web.mip_level,
                origin: web.origin.unwrap_or_default(),
                aspect: web.aspect.unwrap_or_default(),
            },
            &data,
            wgpu::TexelCopyBufferLayout {
                offset: web.offset,
                bytes_per_row: web.bytes_per_row,
                rows_per_image: web.rows_per_image,
            },
            web.size,
        );
        Ok(())
    }

    /// Encodes and submits a recorded command stream.
    #[napi]
    pub fn submit(&self, stream: Uint32Array) -> Result<()> {
        let open = self.open()?;
        let buffer = commands::encode(&open.device, &open.table, &stream)?;
        open.queue.submit([buffer]);
        Ok(())
    }

    /// The web's `mapAsync`.
    #[napi]
    pub fn map(
        &self,
        buffer: u32,
        is_write: bool,
        offset: u32,
        size: u32,
    ) -> Result<AsyncTask<MapBuffer>> {
        let open = self.open()?;
        let found = open.table.buffer(buffer)?;
        let within = range(found, u64::from(offset), Some(u64::from(size)))?;
        Ok(AsyncTask::new(MapBuffer::start(
            &open.device,
            found,
            is_write,
            within,
        )))
    }

    /// A copy of part of a mapped buffer.
    #[napi]
    pub fn read_mapped(&self, buffer: u32, offset: u32, size: u32) -> Result<Uint8Array> {
        let open = self.open()?;
        let found = open.table.buffer(buffer)?;
        let within = range(found, u64::from(offset), Some(u64::from(size)))?;
        let view = found
            .slice(within)
            .get_mapped_range()
            .map_err(GpuError::operation)?;
        Ok(Uint8Array::new(view.to_vec()))
    }

    /// Writes into part of a mapped buffer.
    #[napi]
    pub fn write_mapped(&self, buffer: u32, offset: u32, data: Uint8Array) -> Result<()> {
        let open = self.open()?;
        let found = open.table.buffer(buffer)?;
        let size = u64::try_from(data.len()).map_err(GpuError::operation)?;
        let within = range(found, u64::from(offset), Some(size))?;
        let mut view = found
            .slice(within)
            .get_mapped_range_mut()
            .map_err(GpuError::operation)?;
        view.copy_from_slice(&data);
        Ok(())
    }

    /// The web's `unmap`.
    #[napi]
    pub fn unmap(&self, buffer: u32) -> Result<()> {
        self.open()?.table.buffer(buffer)?.unmap();
        Ok(())
    }

    /// The web's `onSubmittedWorkDone`.
    #[napi]
    pub fn work_done(&self) -> Result<AsyncTask<WorkDone>> {
        Ok(AsyncTask::new(WorkDone(self.open()?.device.clone())))
    }
}
