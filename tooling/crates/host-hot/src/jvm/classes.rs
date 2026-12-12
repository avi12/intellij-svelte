//! Which rebuilt classes a running JVM can take. Standard redefinition cannot add, remove or
//! reshape members, so a class that does is held back, and so is every class that needs something
//! only a held class would bring; the rest are swapped in.

mod anonymous;
#[cfg(test)]
mod corpus;
pub(crate) mod fields;
#[cfg(test)]
mod fixture;
pub(crate) mod hold;
pub(crate) mod jar;
mod parse;
pub(crate) mod version;
