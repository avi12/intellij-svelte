//! Bytes in and out, and the submission of work.

use napi::bindgen_prelude::{AsyncTask, Uint32Array, Uint8Array};
use napi::Result;
use napi_derive::napi;

use crate::commands;
use crate::descriptors as web;
use crate::device::tasks::{MapBuffer, WorkDone};
use crate::device::GpuDevice;
use crate::error::GpuError;
use crate::pixels;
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

    /// The web's `queue.copyExternalImageToTexture` of a picture's RGBA pixels.
    #[napi]
    pub fn copy_external_image(&self, descriptor: String, pixels: Uint8Array) -> Result<()> {
        let open = self.open()?;
        let web: web::ExternalCopy = serde_json::from_str(&descriptor).map_err(GpuError::from)?;
        let texture = open.table.texture(web.texture)?;
        let layout = pixels::Layout::for_format(texture.format()).ok_or_else(|| {
            GpuError::operation(format!(
                "copyExternalImageToTexture cannot write {:?}",
                texture.format()
            ))
        })?;
        let usage = wgpu::TextureUsages::COPY_DST | wgpu::TextureUsages::RENDER_ATTACHMENT;
        let is_writable = texture.usage().contains(usage) && texture.sample_count() == 1;
        if !is_writable {
            return Err(GpuError::operation(
                "copyExternalImageToTexture needs a texture of one sample with COPY_DST and RENDER_ATTACHMENT",
            )
            .into());
        }

        let size = |value: u32| usize::try_from(value).map_err(GpuError::operation);
        let texels = pixels::convert(
            &pixels::Copy {
                layout,
                is_premultiplied: web.is_premultiplied,
                is_flipped: web.is_flipped,
                width: size(web.source_width)?,
                left: size(web.source_left)?,
                top: size(web.source_top)?,
                columns: size(web.columns)?,
                rows: size(web.rows)?,
            },
            &pixels,
        )?;
        open.queue.write_texture(
            wgpu::TexelCopyTextureInfo {
                texture,
                mip_level: web.mip_level,
                origin: web.origin.unwrap_or_default(),
                aspect: web.aspect.unwrap_or_default(),
            },
            &texels,
            wgpu::TexelCopyBufferLayout {
                offset: 0,
                bytes_per_row: Some(
                    web.columns
                        * u32::try_from(layout.texel_bytes()).map_err(GpuError::operation)?,
                ),
                rows_per_image: Some(web.rows),
            },
            wgpu::Extent3d {
                width: web.columns,
                height: web.rows,
                depth_or_array_layers: 1,
            },
        );
        Ok(())
    }

    /// The RGBA pixels of a PNG, JPEG or GIF file.
    #[napi]
    pub fn decode_image(&self, bytes: Uint8Array) -> Result<Uint8Array> {
        self.open()?;
        let decoded = image::load_from_memory(&bytes).map_err(GpuError::operation)?;
        Ok(Uint8Array::new(decoded.into_rgba8().into_raw()))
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
