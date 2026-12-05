//! A render pass.

use crate::commands::{bind_group_words, slice, Opcode, Words};
use crate::error::{GpuError, GpuResult};
use crate::table::Table;

fn operations<V>(load: u32, store: u32, clear: V) -> wgpu::Operations<V> {
    let is_load = load == 0;
    let is_stored = store == 0;
    wgpu::Operations {
        load: if is_load {
            wgpu::LoadOp::Load
        } else {
            wgpu::LoadOp::Clear(clear)
        },
        store: if is_stored {
            wgpu::StoreOp::Store
        } else {
            wgpu::StoreOp::Discard
        },
    }
}

fn color<'table>(
    table: &'table Table,
    words: &mut Words<'_>,
) -> GpuResult<Option<wgpu::RenderPassColorAttachment<'table>>> {
    let view = words.word()?;
    let resolve = words.word()?;
    let (load, store) = (words.word()?, words.word()?);
    let clear = words.color()?;
    let depth_slice = words.optional()?;
    let is_unused = view == 0;
    if is_unused {
        return Ok(None);
    }

    Ok(Some(wgpu::RenderPassColorAttachment {
        view: table.view(view)?,
        depth_slice,
        resolve_target: match resolve {
            0 => None,
            id => Some(table.view(id)?),
        },
        ops: operations(load, store, clear),
    }))
}

fn depth<'table>(
    table: &'table Table,
    words: &mut Words<'_>,
) -> GpuResult<Option<wgpu::RenderPassDepthStencilAttachment<'table>>> {
    let view = words.word()?;
    let is_unused = view == 0;
    if is_unused {
        return Ok(None);
    }

    let (depth_load, depth_store) = (words.optional()?, words.word()?);
    let depth_clear = words.float()?;
    let (stencil_load, stencil_store) = (words.optional()?, words.word()?);
    let stencil_clear = words.word()?;
    Ok(Some(wgpu::RenderPassDepthStencilAttachment {
        view: table.view(view)?,
        depth_ops: depth_load.map(|load| operations(load, depth_store, depth_clear)),
        stencil_ops: stencil_load.map(|load| operations(load, stencil_store, stencil_clear)),
    }))
}

pub(super) fn pass(
    encoder: &mut wgpu::CommandEncoder,
    table: &Table,
    words: &mut Words<'_>,
) -> GpuResult<()> {
    let count = words.word()?;
    let colors = (0..count)
        .map(|_| color(table, words))
        .collect::<GpuResult<Vec<_>>>()?;
    let mut pass = encoder.begin_render_pass(&wgpu::RenderPassDescriptor {
        color_attachments: &colors,
        depth_stencil_attachment: depth(table, words)?,
        ..wgpu::RenderPassDescriptor::default()
    });
    while let Some(code) = words.opcode()? {
        match code {
            Opcode::EndPass => return Ok(()),
            _ => command(&mut pass, table, code, words)?,
        }
    }

    Err(GpuError::operation("the render pass was not ended"))
}

fn command(
    pass: &mut wgpu::RenderPass<'_>,
    table: &Table,
    code: Opcode,
    words: &mut Words<'_>,
) -> GpuResult<()> {
    match code {
        Opcode::SetPipeline => pass.set_pipeline(table.render_pipeline(words.word()?)?),
        Opcode::SetBindGroup => {
            let (index, group, offsets) = bind_group_words(table, words)?;
            pass.set_bind_group(index, group, &offsets);
        }
        Opcode::SetVertexBuffer => {
            let (index, id) = (words.word()?, words.word()?);
            let (offset, size) = (words.size()?, words.optional()?);
            let is_bound = id != 0;
            if is_bound {
                pass.set_vertex_buffer(index, slice(table, id, offset, size)?);
            }
        }
        Opcode::SetIndexBuffer => {
            let id = words.word()?;
            let format = match words.word()? {
                0 => wgpu::IndexFormat::Uint16,
                _ => wgpu::IndexFormat::Uint32,
            };
            let (offset, size) = (words.size()?, words.optional()?);
            pass.set_index_buffer(slice(table, id, offset, size)?, format);
        }
        Opcode::Draw => {
            let (vertices, instances) = (words.word()?, words.word()?);
            let (first, first_instance) = (words.word()?, words.word()?);
            pass.draw(
                first..first.saturating_add(vertices),
                first_instance..first_instance.saturating_add(instances),
            );
        }
        Opcode::DrawIndexed => {
            let (indices, instances) = (words.word()?, words.word()?);
            let first = words.word()?;
            let base = words.signed()?;
            let first_instance = words.word()?;
            pass.draw_indexed(
                first..first.saturating_add(indices),
                base,
                first_instance..first_instance.saturating_add(instances),
            );
        }
        _ => state(pass, table, code, words)?,
    }

    Ok(())
}

fn state(
    pass: &mut wgpu::RenderPass<'_>,
    table: &Table,
    code: Opcode,
    words: &mut Words<'_>,
) -> GpuResult<()> {
    match code {
        Opcode::DrawIndirect => {
            let buffer = table.buffer(words.word()?)?;
            pass.draw_indirect(buffer, words.size()?);
        }
        Opcode::DrawIndexedIndirect => {
            let buffer = table.buffer(words.word()?)?;
            pass.draw_indexed_indirect(buffer, words.size()?);
        }
        Opcode::SetViewport => pass.set_viewport(
            words.float()?,
            words.float()?,
            words.float()?,
            words.float()?,
            words.float()?,
            words.float()?,
        ),
        Opcode::SetScissorRect => {
            pass.set_scissor_rect(words.word()?, words.word()?, words.word()?, words.word()?);
        }
        Opcode::SetBlendConstant => pass.set_blend_constant(words.color()?),
        Opcode::SetStencilReference => pass.set_stencil_reference(words.word()?),
        _ => return Err(GpuError::operation("a render pass takes no such command")),
    }

    Ok(())
}
