//! Brings a canvas's picture to the IDE: copies the texture back, and writes a frame that differs
//! from the last into the other half of a file the host reads.

use std::fs::{File, OpenOptions};
use std::io::{Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};

use crate::error::{GpuError, GpuResult};

const BYTES_PER_PIXEL: u32 = 4;
const CHANNELS: usize = 4;

/// The file of one canvas at one size, and the buffers its frames reuse.
pub(crate) struct Presenter {
    path: PathBuf,
    file: File,
    width: u32,
    height: u32,
    staging: wgpu::Buffer,
    previous: Vec<u8>,
    next: Vec<u8>,
    half: u32,
}

impl Presenter {
    pub(crate) fn new(
        device: &wgpu::Device,
        path: PathBuf,
        width: u32,
        height: u32,
    ) -> GpuResult<Self> {
        let file = OpenOptions::new()
            .write(true)
            .create(true)
            .truncate(true)
            .open(&path)?;
        let staging = device.create_buffer(&wgpu::BufferDescriptor {
            label: None,
            size: u64::from(padded_row(width)) * u64::from(height),
            usage: wgpu::BufferUsages::MAP_READ | wgpu::BufferUsages::COPY_DST,
            mapped_at_creation: false,
        });
        Ok(Self {
            path,
            file,
            width,
            height,
            staging,
            previous: Vec::new(),
            next: Vec::new(),
            half: 1,
        })
    }

    pub(crate) fn fits(&self, path: &Path, width: u32, height: u32) -> bool {
        self.path == path && self.width == width && self.height == height
    }

    /// Submits the copy of the texture into the staging buffer.
    pub(crate) fn copy(&self, device: &wgpu::Device, queue: &wgpu::Queue, texture: &wgpu::Texture) {
        let mut encoder = device.create_command_encoder(&wgpu::CommandEncoderDescriptor::default());
        encoder.copy_texture_to_buffer(
            texture.as_image_copy(),
            wgpu::TexelCopyBufferInfo {
                buffer: &self.staging,
                layout: wgpu::TexelCopyBufferLayout {
                    offset: 0,
                    bytes_per_row: Some(padded_row(self.width)),
                    rows_per_image: None,
                },
            },
            wgpu::Extent3d {
                width: self.width,
                height: self.height,
                depth_or_array_layers: 1,
            },
        );
        queue.submit([encoder.finish()]);
    }

    /// Waits for the copy and writes the frame as BGRA, answering the half it went to, or `None`
    /// when it is the picture already shown.
    pub(crate) fn write(&mut self, device: &wgpu::Device, is_rgba: bool) -> GpuResult<Option<u32>> {
        let slice = self.staging.slice(..);
        slice.map_async(wgpu::MapMode::Read, |_| {});
        device
            .poll(wgpu::PollType::wait_indefinitely())
            .map_err(GpuError::operation)?;
        let row = usize::try_from(self.width.saturating_mul(BYTES_PER_PIXEL))
            .map_err(GpuError::operation)?;
        let padded = usize::try_from(padded_row(self.width)).map_err(GpuError::operation)?;
        {
            let mapped = slice.get_mapped_range().map_err(GpuError::operation)?;
            self.next.clear();
            for line in mapped.chunks_exact(padded) {
                self.next.extend_from_slice(line.get(..row).unwrap_or(line));
            }
        }
        self.staging.unmap();
        if is_rgba {
            for pixel in self.next.as_chunks_mut::<CHANNELS>().0 {
                pixel.swap(0, 2);
            }
        }

        let is_unchanged = self.next == self.previous;
        if is_unchanged {
            return Ok(None);
        }

        self.half = 1 - self.half;
        let length = u64::try_from(self.next.len()).map_err(GpuError::operation)?;
        self.file
            .seek(SeekFrom::Start(length * u64::from(self.half)))?;
        self.file.write_all(&self.next)?;
        std::mem::swap(&mut self.next, &mut self.previous);
        Ok(Some(self.half))
    }
}

impl Drop for Presenter {
    fn drop(&mut self) {
        // The host may still hold the file open; the operating system's temp cleanup takes it then
        drop(std::fs::remove_file(&self.path));
    }
}

fn padded_row(width: u32) -> u32 {
    width
        .saturating_mul(BYTES_PER_PIXEL)
        .next_multiple_of(wgpu::COPY_BYTES_PER_ROW_ALIGNMENT)
}
