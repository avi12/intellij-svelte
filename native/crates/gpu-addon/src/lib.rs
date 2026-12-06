//! The optional Node addon of `intellij-svelte/web-apis/gpu`: `WebGPU` over `wgpu`.
//!
//! Only a plugin that imports that module ships it. Resources live in one table per device, under
//! ids JavaScript chooses; destroying a device frees all of them, which a dev run's swap needs.

pub mod adapter;
mod commands;
mod create;
mod descriptors;
pub mod device;
mod error;
mod pixels;
mod present;
mod table;
