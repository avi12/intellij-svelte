//! Reads the JVM's own spelling of a type, a method or a class (descriptors and
//! generic signatures) into a small tree the Kotlin and TypeScript writers share.

use std::collections::HashSet;
use std::sync::Arc;

use serde::Serialize;

/// A type as the JVM spells it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub(crate) enum JvmType {
    /// One of `ZBCSIJFDV`.
    Primitive {
        code: char,
    },
    Array {
        element: Box<JvmType>,
    },
    /// A class by its binary name, nested classes joined with `$`.
    Class {
        name: Arc<str>,
        args: Vec<TypeArgument>,
    },
    Variable {
        name: Arc<str>,
    },
    /// Kotlin text already written, which no signature reads as.
    Spelled {
        text: String,
    },
}

impl JvmType {
    /// Whether this is the primitive of the code.
    pub(crate) fn is_primitive(&self, wanted: char) -> bool {
        matches!(self, Self::Primitive { code } if *code == wanted)
    }

    /// The class name, when this is a class.
    pub(crate) fn class_name(&self) -> Option<&str> {
        match self {
            Self::Class { name, .. } => Some(name),
            _ => None,
        }
    }
}

/// How a type argument varies: `?`, `? extends X`, `? super X` or a plain type.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum Variance {
    Invariant,
    /// `? extends X`.
    #[serde(rename = "out")]
    Covariant,
    /// `? super X`.
    #[serde(rename = "in")]
    Contravariant,
    Star,
}

/// One argument of a generic class.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub(crate) struct TypeArgument {
    pub(crate) variance: Variance,
    #[serde(rename = "type", skip_serializing_if = "Option::is_none")]
    pub(crate) jvm_type: Option<JvmType>,
}

/// A type parameter of a class or method with its bounds, the class bound first.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub(crate) struct FormalParameter {
    pub(crate) name: Arc<str>,
    pub(crate) bounds: Vec<JvmType>,
}

/// A method's type parameters, parameters and result.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub(crate) struct MethodSignature {
    pub(crate) formals: Vec<FormalParameter>,
    pub(crate) parameters: Vec<JvmType>,
    pub(crate) result: JvmType,
}

/// A class's type parameters and the types it extends or implements, the superclass first.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ClassSignature {
    pub(crate) formals: Vec<FormalParameter>,
    pub(crate) super_types: Vec<JvmType>,
}

/// One copy of each JVM name, shared by every type that mentions it.
#[derive(Debug, Default)]
pub(crate) struct Interner(HashSet<Arc<str>>);

impl Interner {
    /// The shared copy of a name.
    pub(crate) fn intern(&mut self, name: &str) -> Arc<str> {
        if let Some(known) = self.0.get(name) {
            return Arc::clone(known);
        }
        let shared: Arc<str> = Arc::from(name);
        self.0.insert(Arc::clone(&shared));
        shared
    }
}

const PRIMITIVES: &str = "ZBCSIJFDV";

/// Why a signature could not be read: its message, as the TypeScript reader threw it.
pub(crate) type ParseError = String;

struct Reader<'t, 'i> {
    text: &'t str,
    position: usize,
    names: &'i mut Interner,
}

impl Reader<'_, '_> {
    fn is_next(&self, wanted: char) -> bool {
        self.peek() == Some(wanted)
    }

    fn peek(&self) -> Option<char> {
        self.text
            .get(self.position..)
            .and_then(|rest| rest.chars().next())
    }

    fn take(&mut self) -> Result<char, ParseError> {
        let character = self
            .peek()
            .ok_or_else(|| format!("the signature {} ends before it is complete", self.text))?;
        self.position += character.len_utf8();
        Ok(character)
    }

    fn is_at_end(&self) -> bool {
        self.position >= self.text.len()
    }

    fn until(&mut self, stops: &[char]) -> &str {
        let rest = self.text.get(self.position..).unwrap_or_default();
        let length = rest.find(stops).unwrap_or(rest.len());
        self.position += length;
        rest.get(..length).unwrap_or_default()
    }

    fn argument(&mut self) -> Result<TypeArgument, ParseError> {
        match self.peek() {
            Some('*') => {
                self.take()?;
                Ok(TypeArgument {
                    variance: Variance::Star,
                    jvm_type: None,
                })
            }
            Some(marker @ ('+' | '-')) => {
                self.take()?;
                let is_covariant = marker == '+';
                let variance = if is_covariant {
                    Variance::Covariant
                } else {
                    Variance::Contravariant
                };
                Ok(TypeArgument {
                    variance,
                    jvm_type: Some(self.read_type()?),
                })
            }
            _ => Ok(TypeArgument {
                variance: Variance::Invariant,
                jvm_type: Some(self.read_type()?),
            }),
        }
    }

    fn arguments(&mut self) -> Result<Vec<TypeArgument>, ParseError> {
        self.take()?;
        let mut args = Vec::new();
        while !self.is_next('>') {
            args.push(self.argument()?);
        }
        self.take()?;
        Ok(args)
    }

    fn class(&mut self) -> Result<JvmType, ParseError> {
        self.take()?;
        let mut name = self.until(&['<', ';', '.']).replace('/', ".");
        let mut args = Vec::new();
        while !self.is_next(';') {
            if self.is_next('<') {
                args = self.arguments()?;
            } else {
                self.take()?;
                name.push('$');
                name.push_str(self.until(&['<', ';', '.']));
                args = Vec::new();
            }
        }
        self.take()?;
        Ok(JvmType::Class {
            name: self.names.intern(&name),
            args,
        })
    }

    fn read_type(&mut self) -> Result<JvmType, ParseError> {
        match self.peek() {
            Some('L') => self.class(),
            Some('T') => {
                self.take()?;
                let name = self.until(&[';']).to_owned();
                self.take()?;
                Ok(JvmType::Variable {
                    name: self.names.intern(&name),
                })
            }
            Some('[') => {
                self.take()?;
                Ok(JvmType::Array {
                    element: Box::new(self.read_type()?),
                })
            }
            Some(code) if PRIMITIVES.contains(code) => {
                self.take()?;
                Ok(JvmType::Primitive { code })
            }
            Some(marker) => Err(format!("\"{marker}\" is not the start of a JVM type")),
            None => Err(format!(
                "the signature {} ends before it is complete",
                self.text
            )),
        }
    }

    fn formals(&mut self) -> Result<Vec<FormalParameter>, ParseError> {
        let mut formals = Vec::new();
        if !self.is_next('<') {
            return Ok(formals);
        }
        self.take()?;
        while !self.is_next('>') {
            if self.is_at_end() {
                return Err(format!(
                    "the signature {} ends before it is complete",
                    self.text
                ));
            }
            let name = self.until(&[':']).to_owned();
            let mut bounds = Vec::new();
            while self.is_next(':') {
                self.take()?;
                if !self.is_next(':') {
                    bounds.push(self.read_type()?);
                }
            }
            formals.push(FormalParameter {
                name: self.names.intern(&name),
                bounds,
            });
        }
        self.take()?;
        Ok(formals)
    }
}

/// Reads a method's descriptor or generic signature: `(Lfoo/Bar;I)V`.
pub(crate) fn parse_method_signature(
    text: &str,
    names: &mut Interner,
) -> Result<MethodSignature, ParseError> {
    let mut reader = Reader {
        text,
        position: 0,
        names,
    };
    let formals = reader.formals()?;
    reader.take()?;
    let mut parameters = Vec::new();
    while !reader.is_next(')') {
        parameters.push(reader.read_type()?);
    }
    reader.take()?;
    let result = reader.read_type()?;
    Ok(MethodSignature {
        formals,
        parameters,
        result,
    })
}

/// Reads a class's generic signature: `<T:Ljava/lang/Object;>Ljava/lang/Object;Lfoo/Bar<TT;>;`.
pub(crate) fn parse_class_signature(
    text: &str,
    names: &mut Interner,
) -> Result<ClassSignature, ParseError> {
    let mut reader = Reader {
        text,
        position: 0,
        names,
    };
    let formals = reader.formals()?;
    let mut super_types = Vec::new();
    while !reader.is_at_end() {
        super_types.push(reader.read_type()?);
    }
    Ok(ClassSignature {
        formals,
        super_types,
    })
}
