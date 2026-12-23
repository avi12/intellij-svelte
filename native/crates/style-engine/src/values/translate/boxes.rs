//! The box of an element: its background, borders, outline and shadows, and what is done to its picture.

pub(crate) mod background;
pub(crate) mod borders;
pub(crate) mod compositing;
pub(crate) mod corners;
pub(crate) mod filter;
mod layers;
pub(crate) mod masks;
pub(crate) mod nine_slice;
pub(crate) mod outline;
pub(crate) mod pictures;
pub(crate) mod shadows;
pub(crate) mod transform;
