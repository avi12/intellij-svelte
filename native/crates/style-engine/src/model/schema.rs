//! The limits the TypeScript schemas put on what arrives, as types that cannot hold a bad value.

use std::ops::Deref;

use serde::Deserialize;

/// A non-empty name: `z.string().min(1)`.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(try_from = "String")]
pub struct Name(String);

impl TryFrom<String> for Name {
    type Error = &'static str;

    fn try_from(value: String) -> Result<Self, Self::Error> {
        if value.is_empty() {
            return Err("expected a non-empty string");
        }

        Ok(Self(value))
    }
}

impl Deref for Name {
    type Target = str;

    fn deref(&self) -> &str {
        &self.0
    }
}

/// A finite number above zero: `z.number().positive()`.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
#[serde(try_from = "f64")]
pub struct Positive(f64);

impl Positive {
    /// The number.
    pub fn get(self) -> f64 {
        self.0
    }
}

impl TryFrom<f64> for Positive {
    type Error = &'static str;

    fn try_from(value: f64) -> Result<Self, Self::Error> {
        let is_positive = value.is_finite() && value > 0.0;
        if !is_positive {
            return Err("expected a positive number");
        }

        Ok(Self(value))
    }
}

#[cfg(test)]
mod tests {
    use crate::engine::Operation;
    use crate::environment::HostEnvironment;

    #[test]
    fn refuses_what_the_schemas_refuse() {
        let empty = r#"{"op":"create","id":0,"tag":""}"#;
        assert!(serde_json::from_str::<Operation>(empty).is_err());
        let negative = r#"{"op":"dispose","id":-1}"#;
        assert!(serde_json::from_str::<Operation>(negative).is_err());
        let host = |scale: &str, locale: &str| {
            format!(
                r#"{{"reducedMotion":null,"contrast":null,"reducedTransparency":null,"forcedColors":null,"scale":{scale},"hover":null,"anyHover":null,"pointer":null,"anyPointer":null,"update":null,"scripting":null,"displayMode":null,"locale":"{locale}","colorBits":null}}"#
            )
        };
        assert!(serde_json::from_str::<HostEnvironment>(&host("2", "he")).is_ok());
        assert!(serde_json::from_str::<HostEnvironment>(&host("0", "he")).is_err());
        assert!(serde_json::from_str::<HostEnvironment>(&host("2", "")).is_err());
    }
}
