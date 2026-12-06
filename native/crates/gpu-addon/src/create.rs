//! Makes each kind of resource from its web descriptor, with the web's defaults.

use std::borrow::Cow;
use std::num::NonZeroU64;

use serde_json::from_str;
use wgpu::{
    BindingResource, BindingType, BufferBindingType, BufferUsages, ShaderStages, TextureUsages,
};

use crate::descriptors as web;
use crate::error::{GpuError, GpuResult};
use crate::table::{Resource, Table};

mod pipelines;

/// The kinds of resource, as `GpuKind` of the TypeScript side numbers them.
#[derive(Clone, Copy)]
pub(crate) enum Kind {
    Buffer,
    Texture,
    Sampler,
    Shader,
    BindGroupLayout,
    BindGroup,
    PipelineLayout,
    ComputePipeline,
    RenderPipeline,
    QuerySet,
}

impl Kind {
    const ALL: [Self; 10] = [
        Self::Buffer,
        Self::Texture,
        Self::Sampler,
        Self::Shader,
        Self::BindGroupLayout,
        Self::BindGroup,
        Self::PipelineLayout,
        Self::ComputePipeline,
        Self::RenderPipeline,
        Self::QuerySet,
    ];

    pub(crate) fn from_number(number: u32) -> GpuResult<Self> {
        usize::try_from(number)
            .ok()
            .and_then(|index| Self::ALL.get(index).copied())
            .ok_or_else(|| GpuError::operation(format!("no resource kind {number}")))
    }
}

// Each set of flags is two words, the web's own first
fn buffer_usages(web: u32) -> BufferUsages {
    let mut bits = BufferUsages::empty().bits();
    bits.0 = [web, 0];
    BufferUsages::from_bits_truncate(bits)
}

fn stages(web: u32) -> ShaderStages {
    let mut bits = ShaderStages::empty().bits();
    bits.0 = [web, 0];
    ShaderStages::from_bits_truncate(bits)
}

pub(crate) fn resource(
    device: &wgpu::Device,
    table: &Table,
    kind: Kind,
    json: &str,
) -> GpuResult<Resource> {
    Ok(match kind {
        Kind::Buffer => buffer(device, &from_str(json)?),
        Kind::Texture => texture(device, &from_str(json)?),
        Kind::Sampler => sampler(device, &from_str(json)?),
        Kind::Shader => shader(device, from_str(json)?),
        Kind::BindGroupLayout => bind_group_layout(device, &from_str(json)?)?,
        Kind::BindGroup => bind_group(device, table, &from_str(json)?)?,
        Kind::PipelineLayout => pipeline_layout(device, table, &from_str(json)?)?,
        Kind::ComputePipeline => pipelines::compute(device, table, &from_str(json)?)?,
        Kind::RenderPipeline => pipelines::render(device, table, &from_str(json)?)?,
        Kind::QuerySet => query_set(device, &from_str(json)?),
    })
}

fn query_set(device: &wgpu::Device, web: &web::QuerySet) -> Resource {
    Resource::QuerySet(device.create_query_set(&wgpu::QuerySetDescriptor {
        label: None,
        ty: match web.kind {
            web::QueryKind::Occlusion => wgpu::QueryType::Occlusion,
            web::QueryKind::Timestamp => wgpu::QueryType::Timestamp,
        },
        count: web.count,
    }))
}

fn buffer(device: &wgpu::Device, web: &web::Buffer) -> Resource {
    Resource::Buffer(device.create_buffer(&wgpu::BufferDescriptor {
        label: None,
        size: web.size,
        usage: buffer_usages(web.usage),
        mapped_at_creation: web.is_mapped_at_creation,
    }))
}

fn texture(device: &wgpu::Device, web: &web::Texture) -> Resource {
    Resource::Texture(device.create_texture(&wgpu::TextureDescriptor {
        label: None,
        size: web.size,
        mip_level_count: web.mip_level_count.unwrap_or(1),
        sample_count: web.sample_count.unwrap_or(1),
        dimension: web.dimension.unwrap_or(wgpu::TextureDimension::D2),
        format: web.format,
        usage: TextureUsages::from_bits_truncate(web.usage),
        view_formats: &web.view_formats,
        texture_binding_view_dimension: None,
    }))
}

pub(crate) fn view(texture: &wgpu::Texture, json: &str) -> GpuResult<Resource> {
    let web: web::View = from_str(json)?;
    Ok(Resource::View(texture.create_view(
        &wgpu::TextureViewDescriptor {
            label: None,
            format: web.format,
            dimension: web.dimension,
            usage: web.usage.map(TextureUsages::from_bits_truncate),
            aspect: web.aspect.unwrap_or_default(),
            base_mip_level: web.base_mip_level,
            mip_level_count: web.mip_level_count,
            base_array_layer: web.base_array_layer,
            array_layer_count: web.array_layer_count,
            ..wgpu::TextureViewDescriptor::default()
        },
    )))
}

fn sampler(device: &wgpu::Device, web: &web::Sampler) -> Resource {
    let defaults = wgpu::SamplerDescriptor::default();
    Resource::Sampler(device.create_sampler(&wgpu::SamplerDescriptor {
        address_mode_u: web.address_mode_u.unwrap_or_default(),
        address_mode_v: web.address_mode_v.unwrap_or_default(),
        address_mode_w: web.address_mode_w.unwrap_or_default(),
        mag_filter: web.mag_filter.unwrap_or_default(),
        min_filter: web.min_filter.unwrap_or_default(),
        mipmap_filter: web.mipmap_filter.unwrap_or_default(),
        lod_min_clamp: web.lod_min_clamp.unwrap_or(defaults.lod_min_clamp),
        lod_max_clamp: web.lod_max_clamp.unwrap_or(defaults.lod_max_clamp),
        compare: web.compare,
        anisotropy_clamp: web.max_anisotropy.unwrap_or(defaults.anisotropy_clamp),
        ..defaults
    }))
}

fn shader(device: &wgpu::Device, web: web::Shader) -> Resource {
    Resource::Shader(device.create_shader_module(wgpu::ShaderModuleDescriptor {
        label: None,
        source: wgpu::ShaderSource::Wgsl(Cow::Owned(web.code)),
    }))
}

fn binding_type(entry: &web::LayoutEntry) -> GpuResult<BindingType> {
    if let Some(buffer) = &entry.buffer {
        let kind = match buffer.kind {
            web::BufferKind::Uniform => BufferBindingType::Uniform,
            web::BufferKind::Storage => BufferBindingType::Storage { read_only: false },
            web::BufferKind::ReadOnlyStorage => BufferBindingType::Storage { read_only: true },
        };
        return Ok(BindingType::Buffer {
            ty: kind,
            has_dynamic_offset: buffer.has_dynamic_offset,
            min_binding_size: NonZeroU64::new(buffer.min_binding_size),
        });
    }

    if let Some(sampler) = &entry.sampler {
        let kind = sampler.kind.unwrap_or(wgpu::SamplerBindingType::Filtering);
        return Ok(BindingType::Sampler(kind));
    }

    if let Some(texture) = &entry.texture {
        return Ok(BindingType::Texture {
            sample_type: texture.sample_type.unwrap_or_default().native(),
            view_dimension: texture
                .view_dimension
                .unwrap_or(wgpu::TextureViewDimension::D2),
            multisampled: texture.is_multisampled,
        });
    }

    let Some(storage) = &entry.storage_texture else {
        return Err(GpuError::operation(format!(
            "binding {} has no type",
            entry.binding
        )));
    };
    Ok(BindingType::StorageTexture {
        access: storage
            .access
            .unwrap_or(wgpu::StorageTextureAccess::WriteOnly),
        format: storage.format,
        view_dimension: storage
            .view_dimension
            .unwrap_or(wgpu::TextureViewDimension::D2),
    })
}

fn bind_group_layout(device: &wgpu::Device, web: &web::BindGroupLayout) -> GpuResult<Resource> {
    let entries = web
        .entries
        .iter()
        .map(|entry| {
            Ok(wgpu::BindGroupLayoutEntry {
                binding: entry.binding,
                visibility: stages(entry.visibility),
                ty: binding_type(entry)?,
                count: None,
            })
        })
        .collect::<GpuResult<Vec<_>>>()?;
    Ok(Resource::BindGroupLayout(device.create_bind_group_layout(
        &wgpu::BindGroupLayoutDescriptor {
            label: None,
            entries: &entries,
        },
    )))
}

fn bound<'table>(table: &'table Table, web: &web::Binding) -> GpuResult<BindingResource<'table>> {
    Ok(match *web {
        web::Binding::Buffer {
            buffer,
            offset,
            size,
        } => BindingResource::Buffer(wgpu::BufferBinding {
            buffer: table.buffer(buffer)?,
            offset,
            size: size.and_then(NonZeroU64::new),
        }),
        web::Binding::Sampler { id } => BindingResource::Sampler(table.sampler(id)?),
        web::Binding::View { id } => BindingResource::TextureView(table.view(id)?),
    })
}

fn bind_group(device: &wgpu::Device, table: &Table, web: &web::BindGroup) -> GpuResult<Resource> {
    let entries = web
        .entries
        .iter()
        .map(|entry| {
            Ok(wgpu::BindGroupEntry {
                binding: entry.binding,
                resource: bound(table, &entry.resource)?,
            })
        })
        .collect::<GpuResult<Vec<_>>>()?;
    Ok(Resource::BindGroup(device.create_bind_group(
        &wgpu::BindGroupDescriptor {
            label: None,
            layout: table.bind_group_layout(web.layout)?,
            entries: &entries,
        },
    )))
}

fn pipeline_layout(
    device: &wgpu::Device,
    table: &Table,
    web: &web::PipelineLayout,
) -> GpuResult<Resource> {
    let layouts = web
        .bind_group_layouts
        .iter()
        .map(|id| id.map(|id| table.bind_group_layout(id)).transpose())
        .collect::<GpuResult<Vec<_>>>()?;
    Ok(Resource::PipelineLayout(device.create_pipeline_layout(
        &wgpu::PipelineLayoutDescriptor {
            label: None,
            bind_group_layouts: &layouts,
            immediate_size: 0,
        },
    )))
}
