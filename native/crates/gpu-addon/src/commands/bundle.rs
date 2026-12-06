//! A render bundle, recorded from its own stream.

use crate::commands::{draws, Words};
use crate::descriptors as web;
use crate::error::GpuResult;
use crate::table::Table;

pub(crate) fn record(
    device: &wgpu::Device,
    table: &Table,
    web: &web::RenderBundleEncoder,
    stream: &[u32],
) -> GpuResult<wgpu::RenderBundle> {
    let mut encoder = device.create_render_bundle_encoder(&wgpu::RenderBundleEncoderDescriptor {
        label: None,
        color_formats: &web.color_formats,
        depth_stencil: web
            .depth_stencil_format
            .map(|format| wgpu::RenderBundleDepthStencil {
                format,
                depth_read_only: web.is_depth_read_only,
                stencil_read_only: web.is_stencil_read_only,
            }),
        sample_count: web.sample_count.unwrap_or(1),
        multiview: None,
    });
    let mut words = Words::new(stream);
    while let Some(code) = words.opcode()? {
        draws::command(&mut encoder, table, code, &mut words)?;
    }

    Ok(encoder.finish(&wgpu::RenderBundleDescriptor::default()))
}
