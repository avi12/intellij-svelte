//! The descriptors of the compute and render pipelines.

use crate::descriptors::{
    CompareFunction, Face, FrontFace, HashMap, IndexFormat, PrimitiveTopology, StencilOperation,
    TextureFormat, VertexAttribute, VertexStepMode,
};
use serde::Deserialize;

/// One programmable stage of a pipeline.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Stage {
    pub(crate) module: u32,
    pub(crate) entry_point: Option<String>,
    #[serde(default)]
    pub(crate) constants: HashMap<String, f64>,
}

/// The id of a pipeline layout; the web's `"auto"` arrives as `null`.
#[derive(Deserialize)]
pub(crate) struct ComputePipeline {
    pub(crate) layout: Option<u32>,
    pub(crate) compute: Stage,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct VertexBuffer {
    pub(crate) array_stride: u64,
    pub(crate) step_mode: Option<VertexStepMode>,
    pub(crate) attributes: Vec<VertexAttribute>,
}

#[derive(Deserialize)]
pub(crate) struct Vertex {
    #[serde(flatten)]
    pub(crate) stage: Stage,
    #[serde(default)]
    pub(crate) buffers: Vec<Option<VertexBuffer>>,
}

#[derive(Deserialize)]
pub(crate) struct Fragment {
    #[serde(flatten)]
    pub(crate) stage: Stage,
    pub(crate) targets: Vec<Option<Target>>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Target {
    pub(crate) format: TextureFormat,
    pub(crate) blend: Option<Blend>,
    pub(crate) write_mask: Option<u32>,
}

#[derive(Deserialize, Default, Clone, Copy)]
#[serde(default)]
pub(crate) struct Blend {
    pub(crate) color: Component,
    pub(crate) alpha: Component,
}

#[derive(Deserialize, Default, Clone, Copy)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct Component {
    #[serde(rename = "srcFactor")]
    pub(crate) source_factor: Option<wgpu::BlendFactor>,
    #[serde(rename = "dstFactor")]
    pub(crate) destination_factor: Option<wgpu::BlendFactor>,
    pub(crate) operation: Option<wgpu::BlendOperation>,
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct Primitive {
    pub(crate) topology: Option<PrimitiveTopology>,
    pub(crate) strip_index_format: Option<IndexFormat>,
    pub(crate) front_face: Option<FrontFace>,
    pub(crate) cull_mode: Option<CullMode>,
    #[serde(rename = "unclippedDepth")]
    pub(crate) is_depth_unclipped: bool,
}

#[derive(Deserialize, Clone, Copy)]
#[serde(rename_all = "lowercase")]
pub(crate) enum CullMode {
    None,
    Front,
    Back,
}

impl CullMode {
    pub(crate) fn face(self) -> Option<Face> {
        match self {
            Self::None => None,
            Self::Front => Some(Face::Front),
            Self::Back => Some(Face::Back),
        }
    }
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct StencilFace {
    pub(crate) compare: Option<CompareFunction>,
    pub(crate) fail_op: Option<StencilOperation>,
    pub(crate) depth_fail_op: Option<StencilOperation>,
    pub(crate) pass_op: Option<StencilOperation>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct DepthStencil {
    pub(crate) format: TextureFormat,
    pub(crate) depth_write_enabled: Option<bool>,
    pub(crate) depth_compare: Option<CompareFunction>,
    #[serde(default)]
    pub(crate) stencil_front: StencilFace,
    #[serde(default)]
    pub(crate) stencil_back: StencilFace,
    pub(crate) stencil_read_mask: Option<u32>,
    pub(crate) stencil_write_mask: Option<u32>,
    #[serde(default)]
    pub(crate) depth_bias: i32,
    #[serde(default)]
    pub(crate) depth_bias_slope_scale: f32,
    #[serde(default)]
    pub(crate) depth_bias_clamp: f32,
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct Multisample {
    pub(crate) count: Option<u32>,
    pub(crate) mask: Option<u32>,
    #[serde(rename = "alphaToCoverageEnabled")]
    pub(crate) is_alpha_to_coverage_enabled: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RenderPipeline {
    pub(crate) layout: Option<u32>,
    pub(crate) vertex: Vertex,
    pub(crate) fragment: Option<Fragment>,
    #[serde(default)]
    pub(crate) primitive: Primitive,
    pub(crate) depth_stencil: Option<DepthStencil>,
    #[serde(default)]
    pub(crate) multisample: Multisample,
}
