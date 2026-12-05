//! What goes wrong on the way into `wgpu`; validation errors of the GPU itself are reported apart.

use napi::{Error, Status};

#[derive(Debug, thiserror::Error)]
pub(crate) enum GpuError {
    #[error("OperationError: no {kind} has the id {id}")]
    Missing { kind: &'static str, id: u32 },
    #[error("OperationError: {0}")]
    Operation(String),
    #[error("TypeError: the descriptor is not valid: {0}")]
    Descriptor(#[from] serde_json::Error),
    #[error("InvalidStateError: the device is destroyed")]
    Destroyed,
    #[error("OperationError: the frame could not be written: {0}")]
    File(#[from] std::io::Error),
}

impl GpuError {
    pub(crate) fn operation(detail: impl std::fmt::Display) -> Self {
        Self::Operation(detail.to_string())
    }
}

impl From<GpuError> for Error {
    fn from(error: GpuError) -> Self {
        Self::new(Status::GenericFailure, error.to_string())
    }
}

pub(crate) type GpuResult<T> = Result<T, GpuError>;
