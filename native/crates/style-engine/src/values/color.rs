//! Colors beyond hex and `rgb()`: the names, the color functions and the spaces they are in.

mod argb;
mod function;
mod named;
mod relative;
pub(crate) mod space;

pub(crate) use argb::argb;
pub(crate) use function::degrees;
pub(crate) use function::function_color;
pub(crate) use named::named_color;
pub(crate) use relative::relative_color;
