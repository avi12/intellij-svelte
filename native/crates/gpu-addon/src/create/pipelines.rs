//! The compute and render pipelines.

use crate::descriptors as web;
use crate::error::GpuResult;
use crate::table::{Resource, Table};

fn layout(table: &Table, id: Option<u32>) -> GpuResult<Option<&wgpu::PipelineLayout>> {
    id.map(|id| table.pipeline_layout(id)).transpose()
}

fn constants(stage: &web::Stage) -> Vec<(&str, f64)> {
    stage
        .constants
        .iter()
        .map(|(name, value)| (name.as_str(), *value))
        .collect()
}

fn options<'stage>(
    constants: &'stage [(&'stage str, f64)],
) -> wgpu::PipelineCompilationOptions<'stage> {
    wgpu::PipelineCompilationOptions {
        constants,
        ..wgpu::PipelineCompilationOptions::default()
    }
}

pub(super) fn compute(
    device: &wgpu::Device,
    table: &Table,
    web: &web::ComputePipeline,
) -> GpuResult<Resource> {
    let constants = constants(&web.compute);
    Ok(Resource::ComputePipeline(device.create_compute_pipeline(
        &wgpu::ComputePipelineDescriptor {
            label: None,
            layout: layout(table, web.layout)?,
            module: table.shader(web.compute.module)?,
            entry_point: web.compute.entry_point.as_deref(),
            compilation_options: options(&constants),
            cache: None,
        },
    )))
}

fn component(web: web::Component) -> wgpu::BlendComponent {
    wgpu::BlendComponent {
        src_factor: web.source_factor.unwrap_or(wgpu::BlendFactor::One),
        dst_factor: web.destination_factor.unwrap_or(wgpu::BlendFactor::Zero),
        operation: web.operation.unwrap_or_default(),
    }
}

fn target(web: &web::Target) -> wgpu::ColorTargetState {
    wgpu::ColorTargetState {
        format: web.format,
        blend: web.blend.map(|blend| wgpu::BlendState {
            color: component(blend.color),
            alpha: component(blend.alpha),
        }),
        write_mask: web.write_mask.map_or(
            wgpu::ColorWrites::ALL,
            wgpu::ColorWrites::from_bits_truncate,
        ),
    }
}

fn stencil_face(web: &web::StencilFace) -> wgpu::StencilFaceState {
    wgpu::StencilFaceState {
        compare: web.compare.unwrap_or(wgpu::CompareFunction::Always),
        fail_op: web.fail_op.unwrap_or_default(),
        depth_fail_op: web.depth_fail_op.unwrap_or_default(),
        pass_op: web.pass_op.unwrap_or_default(),
    }
}

fn depth_stencil(web: &web::DepthStencil) -> wgpu::DepthStencilState {
    wgpu::DepthStencilState {
        format: web.format,
        depth_write_enabled: web.depth_write_enabled,
        depth_compare: web.depth_compare,
        stencil: wgpu::StencilState {
            front: stencil_face(&web.stencil_front),
            back: stencil_face(&web.stencil_back),
            read_mask: web.stencil_read_mask.unwrap_or(u32::MAX),
            write_mask: web.stencil_write_mask.unwrap_or(u32::MAX),
        },
        bias: wgpu::DepthBiasState {
            constant: web.depth_bias,
            slope_scale: web.depth_bias_slope_scale,
            clamp: web.depth_bias_clamp,
        },
    }
}

fn primitive(web: &web::Primitive) -> wgpu::PrimitiveState {
    wgpu::PrimitiveState {
        topology: web.topology.unwrap_or_default(),
        strip_index_format: web.strip_index_format,
        front_face: web.front_face.unwrap_or_default(),
        cull_mode: web.cull_mode.and_then(web::CullMode::face),
        unclipped_depth: web.is_depth_unclipped,
        ..wgpu::PrimitiveState::default()
    }
}

pub(super) fn render(
    device: &wgpu::Device,
    table: &Table,
    web: &web::RenderPipeline,
) -> GpuResult<Resource> {
    let vertex_constants = constants(&web.vertex.stage);
    let buffers: Vec<_> = web
        .vertex
        .buffers
        .iter()
        .map(|slot| {
            slot.as_ref().map(|buffer| wgpu::VertexBufferLayout {
                array_stride: buffer.array_stride,
                step_mode: buffer.step_mode.unwrap_or_default(),
                attributes: &buffer.attributes,
            })
        })
        .collect();
    let fragment_constants = web
        .fragment
        .as_ref()
        .map(|fragment| constants(&fragment.stage));
    let targets: Vec<_> = web
        .fragment
        .iter()
        .flat_map(|fragment| &fragment.targets)
        .map(|slot| slot.as_ref().map(target))
        .collect();
    let fragment = match (&web.fragment, &fragment_constants) {
        (Some(fragment), Some(constants)) => Some(wgpu::FragmentState {
            module: table.shader(fragment.stage.module)?,
            entry_point: fragment.stage.entry_point.as_deref(),
            compilation_options: options(constants),
            targets: &targets,
        }),
        _ => None,
    };
    Ok(Resource::RenderPipeline(device.create_render_pipeline(
        &wgpu::RenderPipelineDescriptor {
            label: None,
            layout: layout(table, web.layout)?,
            vertex: wgpu::VertexState {
                module: table.shader(web.vertex.stage.module)?,
                entry_point: web.vertex.stage.entry_point.as_deref(),
                compilation_options: options(&vertex_constants),
                buffers: &buffers,
            },
            primitive: primitive(&web.primitive),
            depth_stencil: web.depth_stencil.as_ref().map(depth_stencil),
            multisample: wgpu::MultisampleState {
                count: web.multisample.count.unwrap_or(1),
                mask: web.multisample.mask.map_or(u64::MAX, u64::from),
                alpha_to_coverage_enabled: web.multisample.is_alpha_to_coverage_enabled,
            },
            fragment,
            multiview_mask: None,
            cache: None,
        },
    )))
}
