//! A render pass.

use crate::commands::{draws, timestamp_words, Opcode, Words};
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
    let depth_stencil_attachment = depth(table, words)?;
    let occlusion_query_set = match words.word()? {
        0 => None,
        id => Some(table.query_set(id)?),
    };
    let timestamp_writes =
        timestamp_words(table, words)?.map(|found| wgpu::RenderPassTimestampWrites {
            query_set: found.query_set,
            beginning_of_pass_write_index: found.beginning,
            end_of_pass_write_index: found.end,
        });
    let mut pass = encoder.begin_render_pass(&wgpu::RenderPassDescriptor {
        color_attachments: &colors,
        depth_stencil_attachment,
        occlusion_query_set,
        timestamp_writes,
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
        Opcode::BeginOcclusionQuery => pass.begin_occlusion_query(words.word()?),
        Opcode::EndOcclusionQuery => pass.end_occlusion_query(),
        Opcode::ExecuteBundles => {
            let bundles = words
                .list()?
                .iter()
                .map(|&id| table.bundle(id))
                .collect::<GpuResult<Vec<_>>>()?;
            pass.execute_bundles(bundles);
        }
        _ => draws::command(pass, table, code, words)?,
    }

    Ok(())
}
