//! A compute pass.

use crate::commands::{bind_group_words, timestamp_words, Opcode, Words};
use crate::error::{GpuError, GpuResult};
use crate::table::Table;

pub(super) fn pass(
    encoder: &mut wgpu::CommandEncoder,
    table: &Table,
    words: &mut Words<'_>,
) -> GpuResult<()> {
    let timestamp_writes =
        timestamp_words(table, words)?.map(|found| wgpu::ComputePassTimestampWrites {
            query_set: found.query_set,
            beginning_of_pass_write_index: found.beginning,
            end_of_pass_write_index: found.end,
        });
    let mut pass = encoder.begin_compute_pass(&wgpu::ComputePassDescriptor {
        timestamp_writes,
        ..wgpu::ComputePassDescriptor::default()
    });
    while let Some(code) = words.opcode()? {
        match code {
            Opcode::EndPass => return Ok(()),
            Opcode::SetPipeline => pass.set_pipeline(table.compute_pipeline(words.word()?)?),
            Opcode::SetBindGroup => {
                let (index, group, offsets) = bind_group_words(table, words)?;
                pass.set_bind_group(index, group, offsets);
            }
            Opcode::Dispatch => {
                pass.dispatch_workgroups(words.word()?, words.word()?, words.word()?);
            }
            Opcode::DispatchIndirect => {
                let buffer = table.buffer(words.word()?)?;
                pass.dispatch_workgroups_indirect(buffer, words.size()?);
            }
            _ => return Err(GpuError::operation("a compute pass takes no such command")),
        }
    }

    Err(GpuError::operation("the compute pass was not ended"))
}
