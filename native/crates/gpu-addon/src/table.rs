//! The resources of one device by the ids JavaScript gave them.

use std::collections::HashMap;
use std::ops::Range;

use crate::error::{GpuError, GpuResult};

pub(crate) enum Resource {
    Buffer(wgpu::Buffer),
    Texture(wgpu::Texture),
    View(wgpu::TextureView),
    Sampler(wgpu::Sampler),
    Shader(wgpu::ShaderModule),
    BindGroupLayout(wgpu::BindGroupLayout),
    BindGroup(wgpu::BindGroup),
    PipelineLayout(wgpu::PipelineLayout),
    ComputePipeline(wgpu::ComputePipeline),
    RenderPipeline(wgpu::RenderPipeline),
    Bundle(wgpu::RenderBundle),
    QuerySet(wgpu::QuerySet),
}

#[derive(Default)]
pub(crate) struct Table(HashMap<u32, Resource>);

macro_rules! accessor {
    ($name:ident, $variant:ident, $type:ty, $kind:literal) => {
        pub(crate) fn $name(&self, id: u32) -> GpuResult<&$type> {
            match self.0.get(&id) {
                Some(Resource::$variant(found)) => Ok(found),
                _ => Err(GpuError::Missing { kind: $kind, id }),
            }
        }
    };
}

impl Table {
    accessor!(buffer, Buffer, wgpu::Buffer, "buffer");
    accessor!(texture, Texture, wgpu::Texture, "texture");
    accessor!(view, View, wgpu::TextureView, "texture view");
    accessor!(sampler, Sampler, wgpu::Sampler, "sampler");
    accessor!(shader, Shader, wgpu::ShaderModule, "shader module");
    accessor!(
        bind_group_layout,
        BindGroupLayout,
        wgpu::BindGroupLayout,
        "bind group layout"
    );
    accessor!(bind_group, BindGroup, wgpu::BindGroup, "bind group");
    accessor!(
        pipeline_layout,
        PipelineLayout,
        wgpu::PipelineLayout,
        "pipeline layout"
    );
    accessor!(
        compute_pipeline,
        ComputePipeline,
        wgpu::ComputePipeline,
        "compute pipeline"
    );
    accessor!(
        render_pipeline,
        RenderPipeline,
        wgpu::RenderPipeline,
        "render pipeline"
    );

    accessor!(bundle, Bundle, wgpu::RenderBundle, "render bundle");

    accessor!(query_set, QuerySet, wgpu::QuerySet, "query set");

    pub(crate) fn insert(&mut self, id: u32, resource: Resource) {
        self.0.insert(id, resource);
    }

    pub(crate) fn remove(&mut self, id: u32) -> Option<Resource> {
        self.0.remove(&id)
    }

    pub(crate) fn len(&self) -> usize {
        self.0.len()
    }

    pub(crate) fn clear(&mut self) {
        self.0.clear();
    }
}

/// A range of a buffer that `wgpu` accepts; its own check panics, which would end the process.
pub(crate) fn range(
    buffer: &wgpu::Buffer,
    offset: u64,
    size: Option<u64>,
) -> GpuResult<Range<u64>> {
    let end = match size {
        Some(size) => offset.checked_add(size),
        None => Some(buffer.size()),
    };
    match end {
        Some(end) if offset < end && end <= buffer.size() => Ok(offset..end),
        _ => Err(GpuError::operation(format!(
            "the range at {offset} does not fit a buffer of {} bytes",
            buffer.size()
        ))),
    }
}
