//! The web's descriptors as JavaScript serialises them: `camelCase` keys, resources as their ids.

use std::collections::HashMap;

use serde::Deserialize;
use wgpu::{
    AddressMode, CompareFunction, Extent3d, Face, FilterMode, FrontFace, IndexFormat,
    MipmapFilterMode, PrimitiveTopology, SamplerBindingType, StencilOperation,
    StorageTextureAccess, TextureAspect, TextureDimension, TextureFormat, TextureViewDimension,
    VertexAttribute, VertexStepMode,
};

mod pipelines;

pub(crate) use pipelines::*;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Buffer {
    pub(crate) size: u64,
    pub(crate) usage: u32,
    #[serde(default, rename = "mappedAtCreation")]
    pub(crate) is_mapped_at_creation: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Texture {
    pub(crate) size: Extent3d,
    pub(crate) mip_level_count: Option<u32>,
    pub(crate) sample_count: Option<u32>,
    pub(crate) dimension: Option<TextureDimension>,
    pub(crate) format: TextureFormat,
    pub(crate) usage: u32,
    #[serde(default)]
    pub(crate) view_formats: Vec<TextureFormat>,
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct View {
    pub(crate) format: Option<TextureFormat>,
    pub(crate) dimension: Option<TextureViewDimension>,
    pub(crate) usage: Option<u32>,
    pub(crate) aspect: Option<TextureAspect>,
    pub(crate) base_mip_level: u32,
    pub(crate) mip_level_count: Option<u32>,
    pub(crate) base_array_layer: u32,
    pub(crate) array_layer_count: Option<u32>,
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct Sampler {
    pub(crate) address_mode_u: Option<AddressMode>,
    pub(crate) address_mode_v: Option<AddressMode>,
    pub(crate) address_mode_w: Option<AddressMode>,
    pub(crate) mag_filter: Option<FilterMode>,
    pub(crate) min_filter: Option<FilterMode>,
    pub(crate) mipmap_filter: Option<MipmapFilterMode>,
    pub(crate) lod_min_clamp: Option<f32>,
    pub(crate) lod_max_clamp: Option<f32>,
    pub(crate) compare: Option<CompareFunction>,
    pub(crate) max_anisotropy: Option<u16>,
}

#[derive(Deserialize)]
pub(crate) struct Shader {
    pub(crate) code: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct LayoutEntry {
    pub(crate) binding: u32,
    pub(crate) visibility: u32,
    pub(crate) buffer: Option<BufferLayout>,
    pub(crate) sampler: Option<SamplerLayout>,
    pub(crate) texture: Option<TextureLayout>,
    pub(crate) storage_texture: Option<StorageTextureLayout>,
}

#[derive(Deserialize, Default, Clone, Copy)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum BufferKind {
    #[default]
    Uniform,
    Storage,
    ReadOnlyStorage,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct BufferLayout {
    #[serde(default, rename = "type")]
    pub(crate) kind: BufferKind,
    #[serde(default)]
    pub(crate) has_dynamic_offset: bool,
    #[serde(default)]
    pub(crate) min_binding_size: u64,
}

#[derive(Deserialize)]
pub(crate) struct SamplerLayout {
    #[serde(rename = "type")]
    pub(crate) kind: Option<SamplerBindingType>,
}

#[derive(Deserialize, Clone, Copy, Default)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum SampleType {
    #[default]
    Float,
    UnfilterableFloat,
    Depth,
    Sint,
    Uint,
}

impl SampleType {
    pub(crate) fn native(self) -> wgpu::TextureSampleType {
        match self {
            Self::Float => wgpu::TextureSampleType::Float { filterable: true },
            Self::UnfilterableFloat => wgpu::TextureSampleType::Float { filterable: false },
            Self::Depth => wgpu::TextureSampleType::Depth,
            Self::Sint => wgpu::TextureSampleType::Sint,
            Self::Uint => wgpu::TextureSampleType::Uint,
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TextureLayout {
    pub(crate) sample_type: Option<SampleType>,
    pub(crate) view_dimension: Option<TextureViewDimension>,
    #[serde(default, rename = "multisampled")]
    pub(crate) is_multisampled: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct StorageTextureLayout {
    pub(crate) access: Option<StorageTextureAccess>,
    pub(crate) format: TextureFormat,
    pub(crate) view_dimension: Option<TextureViewDimension>,
}

#[derive(Deserialize)]
pub(crate) struct BindGroupLayout {
    pub(crate) entries: Vec<LayoutEntry>,
}

/// A bound resource: a sampler or view by its id, or a part of a buffer.
#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub(crate) enum Binding {
    Buffer {
        buffer: u32,
        #[serde(default)]
        offset: u64,
        size: Option<u64>,
    },
    Sampler {
        id: u32,
    },
    View {
        id: u32,
    },
}

#[derive(Deserialize)]
pub(crate) struct BindGroupEntry {
    pub(crate) binding: u32,
    pub(crate) resource: Binding,
}

#[derive(Deserialize)]
pub(crate) struct BindGroup {
    pub(crate) layout: u32,
    pub(crate) entries: Vec<BindGroupEntry>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PipelineLayout {
    pub(crate) bind_group_layouts: Vec<Option<u32>>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RenderBundleEncoder {
    pub(crate) color_formats: Vec<Option<TextureFormat>>,
    pub(crate) depth_stencil_format: Option<TextureFormat>,
    pub(crate) sample_count: Option<u32>,
    #[serde(default, rename = "depthReadOnly")]
    pub(crate) is_depth_read_only: bool,
    #[serde(default, rename = "stencilReadOnly")]
    pub(crate) is_stencil_read_only: bool,
}

#[derive(Deserialize, Clone, Copy)]
#[serde(rename_all = "lowercase")]
pub(crate) enum QueryKind {
    Occlusion,
    Timestamp,
}

#[derive(Deserialize)]
pub(crate) struct QuerySet {
    #[serde(rename = "type")]
    pub(crate) kind: QueryKind,
    pub(crate) count: u32,
}

/// What `copyExternalImageToTexture` names beside the pixels: the picture's part and the texture.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ExternalCopy {
    pub(crate) texture: u32,
    #[serde(default)]
    pub(crate) mip_level: u32,
    pub(crate) origin: Option<wgpu::Origin3d>,
    pub(crate) aspect: Option<TextureAspect>,
    #[serde(default, rename = "premultipliedAlpha")]
    pub(crate) is_premultiplied: bool,
    #[serde(default, rename = "flipY")]
    pub(crate) is_flipped: bool,
    pub(crate) source_width: u32,
    pub(crate) source_left: u32,
    pub(crate) source_top: u32,
    pub(crate) columns: u32,
    pub(crate) rows: u32,
}

/// What `writeTexture` names beside the bytes.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct WriteTexture {
    pub(crate) texture: u32,
    #[serde(default)]
    pub(crate) mip_level: u32,
    pub(crate) origin: Option<wgpu::Origin3d>,
    pub(crate) aspect: Option<TextureAspect>,
    #[serde(default)]
    pub(crate) offset: u64,
    pub(crate) bytes_per_row: Option<u32>,
    pub(crate) rows_per_image: Option<u32>,
    pub(crate) size: Extent3d,
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct Adapter {
    pub(crate) power_preference: Option<wgpu::PowerPreference>,
    #[serde(rename = "forceFallbackAdapter")]
    pub(crate) should_force_fallback_adapter: bool,
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct Device {
    pub(crate) required_features: Vec<String>,
    pub(crate) required_limits: serde_json::Map<String, serde_json::Value>,
}
