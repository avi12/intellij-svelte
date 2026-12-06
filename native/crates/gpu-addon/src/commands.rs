//! Replays the commands JavaScript recorded: a stream of words, each command an opcode and its
//! arguments. Floats travel as their bits, and a missing value is `u32::MAX`.

use crate::error::{GpuError, GpuResult};
use crate::table::{range, Table};

pub(crate) mod bundle;
mod compute;
mod copies;
mod draws;
mod render;

/// Marks a value the web leaves out.
const NONE: u32 = u32::MAX;

/// The opcodes, as `GpuOp` of the TypeScript side numbers them.
#[derive(Clone, Copy)]
pub(crate) enum Opcode {
    CopyBufferToBuffer,
    CopyBufferToTexture,
    CopyTextureToBuffer,
    CopyTextureToTexture,
    ClearBuffer,
    BeginComputePass,
    BeginRenderPass,
    EndPass,
    SetPipeline,
    SetBindGroup,
    Dispatch,
    DispatchIndirect,
    SetVertexBuffer,
    SetIndexBuffer,
    Draw,
    DrawIndexed,
    DrawIndirect,
    DrawIndexedIndirect,
    SetViewport,
    SetScissorRect,
    SetBlendConstant,
    SetStencilReference,
    ExecuteBundles,
    BeginOcclusionQuery,
    EndOcclusionQuery,
    ResolveQuerySet,
}

impl Opcode {
    const ALL: [Self; 26] = [
        Self::CopyBufferToBuffer,
        Self::CopyBufferToTexture,
        Self::CopyTextureToBuffer,
        Self::CopyTextureToTexture,
        Self::ClearBuffer,
        Self::BeginComputePass,
        Self::BeginRenderPass,
        Self::EndPass,
        Self::SetPipeline,
        Self::SetBindGroup,
        Self::Dispatch,
        Self::DispatchIndirect,
        Self::SetVertexBuffer,
        Self::SetIndexBuffer,
        Self::Draw,
        Self::DrawIndexed,
        Self::DrawIndirect,
        Self::DrawIndexedIndirect,
        Self::SetViewport,
        Self::SetScissorRect,
        Self::SetBlendConstant,
        Self::SetStencilReference,
        Self::ExecuteBundles,
        Self::BeginOcclusionQuery,
        Self::EndOcclusionQuery,
        Self::ResolveQuerySet,
    ];
}

/// Reads the stream word by word.
pub(crate) struct Words<'stream>(std::slice::Iter<'stream, u32>);

impl<'stream> Words<'stream> {
    pub(crate) fn new(words: &'stream [u32]) -> Self {
        Self(words.iter())
    }

    pub(crate) fn word(&mut self) -> GpuResult<u32> {
        self.0
            .next()
            .copied()
            .ok_or_else(|| GpuError::operation("the command stream ends early"))
    }

    pub(crate) fn optional(&mut self) -> GpuResult<Option<u32>> {
        Ok(Some(self.word()?).filter(|&word| word != NONE))
    }

    pub(crate) fn size(&mut self) -> GpuResult<u64> {
        self.word().map(u64::from)
    }

    pub(crate) fn float(&mut self) -> GpuResult<f32> {
        self.word().map(f32::from_bits)
    }

    pub(crate) fn color(&mut self) -> GpuResult<wgpu::Color> {
        Ok(wgpu::Color {
            r: f64::from(self.float()?),
            g: f64::from(self.float()?),
            b: f64::from(self.float()?),
            a: f64::from(self.float()?),
        })
    }

    pub(crate) fn signed(&mut self) -> GpuResult<i32> {
        self.word()
            .map(|word| i32::from_ne_bytes(word.to_ne_bytes()))
    }

    /// A count and that many words, borrowed from the stream.
    pub(crate) fn list(&mut self) -> GpuResult<&'stream [u32]> {
        let count = usize::try_from(self.word()?).map_err(GpuError::operation)?;
        let (taken, rest) = self
            .0
            .as_slice()
            .split_at_checked(count)
            .ok_or_else(|| GpuError::operation("the command stream ends early"))?;
        self.0 = rest.iter();
        Ok(taken)
    }

    fn opcode(&mut self) -> GpuResult<Option<Opcode>> {
        let Some(&word) = self.0.next() else {
            return Ok(None);
        };
        usize::try_from(word)
            .ok()
            .and_then(|index| Opcode::ALL.get(index).copied())
            .map(Some)
            .ok_or_else(|| GpuError::operation(format!("no command {word}")))
    }
}

/// Encodes the whole stream into one command buffer.
pub(crate) fn encode(
    device: &wgpu::Device,
    table: &Table,
    stream: &[u32],
) -> GpuResult<wgpu::CommandBuffer> {
    let mut encoder = device.create_command_encoder(&wgpu::CommandEncoderDescriptor::default());
    let mut words = Words::new(stream);
    while let Some(code) = words.opcode()? {
        match code {
            Opcode::BeginComputePass => compute::pass(&mut encoder, table, &mut words)?,
            Opcode::BeginRenderPass => render::pass(&mut encoder, table, &mut words)?,
            _ => copies::command(&mut encoder, table, code, &mut words)?,
        }
    }

    Ok(encoder.finish())
}

/// `setBindGroup`, which both kinds of pass take: the index, the group and its dynamic offsets.
fn bind_group_words<'table, 'stream>(
    table: &'table Table,
    words: &mut Words<'stream>,
) -> GpuResult<(u32, Option<&'table wgpu::BindGroup>, &'stream [u32])> {
    let index = words.word()?;
    let group = match words.word()? {
        0 => None,
        id => Some(table.bind_group(id)?),
    };
    Ok((index, group, words.list()?))
}

/// Where a pass writes its timestamps.
struct Timestamps<'table> {
    query_set: &'table wgpu::QuerySet,
    beginning: Option<u32>,
    end: Option<u32>,
}

/// The query set, 0 for none, then the two indexes.
fn timestamp_words<'table>(
    table: &'table Table,
    words: &mut Words<'_>,
) -> GpuResult<Option<Timestamps<'table>>> {
    let id = words.word()?;
    let (beginning, end) = (words.optional()?, words.optional()?);
    let is_unused = id == 0;
    if is_unused {
        return Ok(None);
    }

    Ok(Some(Timestamps {
        query_set: table.query_set(id)?,
        beginning,
        end,
    }))
}

fn slice(
    table: &Table,
    id: u32,
    offset: u64,
    size: Option<u32>,
) -> GpuResult<wgpu::BufferSlice<'_>> {
    let buffer = table.buffer(id)?;
    Ok(buffer.slice(range(buffer, offset, size.map(u64::from))?))
}
