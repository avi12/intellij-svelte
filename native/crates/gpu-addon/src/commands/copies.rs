//! The commands outside a pass.

use crate::commands::{Opcode, Words};
use crate::error::{GpuError, GpuResult};
use crate::table::Table;

const ASPECTS: [wgpu::TextureAspect; 3] = [
    wgpu::TextureAspect::All,
    wgpu::TextureAspect::StencilOnly,
    wgpu::TextureAspect::DepthOnly,
];

fn texture<'table>(
    table: &'table Table,
    words: &mut Words<'_>,
) -> GpuResult<wgpu::TexelCopyTextureInfo<'table>> {
    let id = words.word()?;
    let mip_level = words.word()?;
    let origin = wgpu::Origin3d {
        x: words.word()?,
        y: words.word()?,
        z: words.word()?,
    };
    let aspect = usize::try_from(words.word()?)
        .ok()
        .and_then(|index| ASPECTS.get(index).copied())
        .unwrap_or_default();
    Ok(wgpu::TexelCopyTextureInfo {
        texture: table.texture(id)?,
        mip_level,
        origin,
        aspect,
    })
}

fn buffer<'table>(
    table: &'table Table,
    words: &mut Words<'_>,
) -> GpuResult<wgpu::TexelCopyBufferInfo<'table>> {
    let id = words.word()?;
    Ok(wgpu::TexelCopyBufferInfo {
        buffer: table.buffer(id)?,
        layout: wgpu::TexelCopyBufferLayout {
            offset: words.size()?,
            bytes_per_row: words.optional()?,
            rows_per_image: words.optional()?,
        },
    })
}

fn extent(words: &mut Words<'_>) -> GpuResult<wgpu::Extent3d> {
    Ok(wgpu::Extent3d {
        width: words.word()?,
        height: words.word()?,
        depth_or_array_layers: words.word()?,
    })
}

pub(super) fn command(
    encoder: &mut wgpu::CommandEncoder,
    table: &Table,
    code: Opcode,
    words: &mut Words<'_>,
) -> GpuResult<()> {
    match code {
        Opcode::CopyBufferToBuffer => {
            let source = table.buffer(words.word()?)?;
            let source_offset = words.size()?;
            let target = table.buffer(words.word()?)?;
            let target_offset = words.size()?;
            let size = words.size()?;
            encoder.copy_buffer_to_buffer(source, source_offset, target, target_offset, size);
        }
        Opcode::CopyBufferToTexture => {
            let source = buffer(table, words)?;
            let target = texture(table, words)?;
            encoder.copy_buffer_to_texture(source, target, extent(words)?);
        }
        Opcode::CopyTextureToBuffer => {
            let source = texture(table, words)?;
            let target = buffer(table, words)?;
            encoder.copy_texture_to_buffer(source, target, extent(words)?);
        }
        Opcode::CopyTextureToTexture => {
            let source = texture(table, words)?;
            let target = texture(table, words)?;
            encoder.copy_texture_to_texture(source, target, extent(words)?);
        }
        Opcode::ClearBuffer => {
            let target = table.buffer(words.word()?)?;
            let offset = words.size()?;
            encoder.clear_buffer(target, offset, words.optional()?.map(u64::from));
        }
        Opcode::ResolveQuerySet => {
            let set = table.query_set(words.word()?)?;
            let first = words.word()?;
            let range = first..first.saturating_add(words.word()?);
            let target = table.buffer(words.word()?)?;
            encoder.resolve_query_set(set, range, target, words.size()?);
        }
        _ => return Err(GpuError::operation("a pass command came outside a pass")),
    }

    Ok(())
}
