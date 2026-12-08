//! The commands a render pass and a render bundle share.

use wgpu::util::RenderEncoder;

use crate::commands::{bind_group_words, slice, Opcode, Words};
use crate::error::{GpuError, GpuResult};
use crate::table::Table;

/// The number `src/web-apis/gpu/commands/render-commands.ts` sends for 16-bit indices.
const UINT16_FORMAT: u32 = 0;

pub(super) fn command<'encoder>(
    encoder: &mut impl RenderEncoder<'encoder>,
    table: &Table,
    code: Opcode,
    words: &mut Words<'_>,
) -> GpuResult<()> {
    match code {
        Opcode::SetPipeline => encoder.set_pipeline(table.render_pipeline(words.word()?)?),
        Opcode::SetBindGroup => {
            let (index, group, offsets) = bind_group_words(table, words)?;
            encoder.set_bind_group(index, group, offsets);
        }
        Opcode::SetVertexBuffer => {
            let (index, id) = (words.word()?, words.word()?);
            let (offset, size) = (words.size()?, words.optional()?);
            let is_bound = id != 0;
            if is_bound {
                encoder.set_vertex_buffer(index, Some(slice(table, id, offset, size)?));
            }
        }
        Opcode::SetIndexBuffer => {
            let id = words.word()?;
            let format = match words.word()? {
                UINT16_FORMAT => wgpu::IndexFormat::Uint16,
                _ => wgpu::IndexFormat::Uint32,
            };
            let (offset, size) = (words.size()?, words.optional()?);
            encoder.set_index_buffer(slice(table, id, offset, size)?, format);
        }
        Opcode::Draw => {
            let (vertices, instances) = (words.word()?, words.word()?);
            let (first, first_instance) = (words.word()?, words.word()?);
            encoder.draw(
                first..first.saturating_add(vertices),
                first_instance..first_instance.saturating_add(instances),
            );
        }
        Opcode::DrawIndexed => {
            let (indices, instances) = (words.word()?, words.word()?);
            let first = words.word()?;
            let base = words.signed()?;
            let first_instance = words.word()?;
            encoder.draw_indexed(
                first..first.saturating_add(indices),
                base,
                first_instance..first_instance.saturating_add(instances),
            );
        }
        Opcode::DrawIndirect => {
            let buffer = table.buffer(words.word()?)?;
            encoder.draw_indirect(buffer, words.size()?);
        }
        Opcode::DrawIndexedIndirect => {
            let buffer = table.buffer(words.word()?)?;
            encoder.draw_indexed_indirect(buffer, words.size()?);
        }
        _ => return Err(GpuError::operation("a render pass takes no such command")),
    }

    Ok(())
}
