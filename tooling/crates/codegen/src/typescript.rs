//! Reads the constants of a `TypeScript` module without running it.

use std::path::Path;

use oxc::allocator::Allocator;
use oxc::ast::ast::{
    BindingPattern, Declaration, Expression, ImportDeclarationSpecifier, ObjectExpression,
    ObjectPropertyKind, Program, PropertyKey, Statement,
};
use oxc::parser::Parser;
use oxc::span::SourceType;

use crate::error::{Error, Result};
use crate::output;

const OBJECT: &str = "an object literal";
const INTEGER: &str = "a whole number";

/// One `NAME: "value"` member.
#[derive(Debug, PartialEq, Eq)]
pub(crate) struct Constant {
    pub(crate) name: String,
    pub(crate) value: String,
}

/// A module's source text.
pub(crate) struct Module<'file> {
    file: &'file str,
    text: String,
}

/// A parsed module.
pub(crate) struct Parsed<'file, 'a> {
    file: &'file str,
    program: &'a Program<'a>,
}

/// An exported object literal.
pub(crate) struct Object<'file, 'a> {
    file: &'file str,
    constant: &'a str,
    expression: &'a ObjectExpression<'a>,
}

/// One member of an object literal.
pub(crate) enum Member<'a> {
    Constant(Constant),
    Spread(&'a str),
}

impl<'file> Module<'file> {
    pub(crate) fn read(root: &Path, file: &'file str) -> Result<Self> {
        let text = output::read(&root.join(file))?;
        Ok(Self { file, text })
    }

    /// Parses the module and hands it to `visit`, whose result may not borrow from the tree.
    pub(crate) fn parse<T>(&self, visit: impl FnOnce(&Parsed<'_, '_>) -> Result<T>) -> Result<T> {
        let allocator = Allocator::default();
        let parsed = Parser::new(&allocator, &self.text, SourceType::ts()).parse();
        if let Some(error) = parsed.diagnostics.first() {
            return Err(Error::Syntax {
                file: self.file.to_owned(),
                reason: error.to_string(),
            });
        }
        visit(&Parsed {
            file: self.file,
            program: &parsed.program,
        })
    }
}

impl<'a> Parsed<'_, 'a> {
    /// The value of `export const <constant> = …`, without `as const` and the like.
    fn exported(&self, constant: &str) -> Option<&'a Expression<'a>> {
        self.program
            .body
            .iter()
            .filter_map(|statement| match statement {
                Statement::ExportDeclaration(export) => Some(&export.declaration),
                _ => None,
            })
            .filter_map(|declaration| match declaration {
                Declaration::VariableDeclaration(variable) => Some(&variable.declarations),
                _ => None,
            })
            .flatten()
            .find(|declarator| {
                matches!(&declarator.id, BindingPattern::BindingIdentifier(id) if id.name == constant)
            })
            .and_then(|declarator| declarator.init.as_ref())
            .map(Expression::get_inner_expression)
    }

    /// The object literal `const <constant> = {…}` declares, exported or not.
    pub(crate) fn local_object(&self, constant: &str) -> Result<&'a ObjectExpression<'a>> {
        self.program
            .body
            .iter()
            .filter_map(|statement| match statement {
                Statement::VariableDeclaration(variable) => Some(&variable.declarations),
                _ => None,
            })
            .flatten()
            .find(|declarator| {
                matches!(&declarator.id, BindingPattern::BindingIdentifier(id) if id.name == constant)
            })
            .and_then(|declarator| match declarator.init.as_ref()?.get_inner_expression() {
                Expression::ObjectExpression(object) => Some(&**object),
                _ => None,
            })
            .ok_or_else(|| self.missing(constant, OBJECT))
    }

    fn missing(&self, constant: &str, expected: &'static str) -> Error {
        Error::MissingExport {
            file: self.file.to_owned(),
            constant: constant.to_owned(),
            expected,
        }
    }

    pub(crate) fn object<'b>(&'b self, constant: &'b str) -> Result<Object<'b, 'b>>
    where
        'a: 'b,
    {
        let Some(Expression::ObjectExpression(expression)) = self.exported(constant) else {
            return Err(self.missing(constant, OBJECT));
        };
        Ok(Object {
            file: self.file,
            constant,
            expression,
        })
    }

    pub(crate) fn integer(&self, constant: &str) -> Result<u32> {
        let Some(Expression::NumericLiteral(literal)) = self.exported(constant) else {
            return Err(self.missing(constant, INTEGER));
        };
        literal
            .raw
            .and_then(|raw| raw.as_str().parse().ok())
            .ok_or_else(|| self.missing(constant, INTEGER))
    }

    /// The module specifier `name` is imported from.
    pub(crate) fn import_source(&self, name: &str) -> Option<&'a str> {
        self.program.body.iter().find_map(|statement| {
            let Statement::ImportDeclaration(import) = statement else {
                return None;
            };
            let is_imported = import.specifiers.iter().flatten().any(|specifier| {
                matches!(specifier, ImportDeclarationSpecifier::ImportSpecifier(one) if one.local.name == name)
            });
            is_imported.then(|| import.source.value.as_str()).flatten()
        })
    }
}

impl<'a> Object<'_, 'a> {
    fn not_literal(&self) -> Error {
        Error::NotLiteral {
            file: self.file.to_owned(),
            constant: self.constant.to_owned(),
        }
    }

    fn member(&self, property: &'a ObjectPropertyKind<'a>) -> Result<Member<'a>> {
        let property = match property {
            ObjectPropertyKind::SpreadProperty(spread) => {
                let Expression::Identifier(identifier) = &spread.argument else {
                    return Err(self.not_literal());
                };
                return Ok(Member::Spread(identifier.name.as_str()));
            }
            ObjectPropertyKind::ObjectProperty(property) => property,
            ObjectPropertyKind::MethodProperty(_) => return Err(self.not_literal()),
        };
        let name = match &property.key {
            PropertyKey::StaticIdentifier(identifier) => identifier.name.as_str(),
            PropertyKey::StringLiteral(literal) => {
                literal.value.as_str().ok_or_else(|| self.not_literal())?
            }
            _ => return Err(self.not_literal()),
        };
        let Expression::StringLiteral(value) = property.value.get_inner_expression() else {
            return Err(self.not_literal());
        };
        Ok(Member::Constant(Constant {
            name: name.to_owned(),
            value: value
                .value
                .as_str()
                .ok_or_else(|| self.not_literal())?
                .to_owned(),
        }))
    }

    pub(crate) fn members(&self) -> Result<Vec<Member<'a>>> {
        self.expression
            .properties
            .iter()
            .map(|property| self.member(property))
            .collect()
    }

    /// The members of an object that spreads nothing.
    pub(crate) fn constants(&self) -> Result<Vec<Constant>> {
        self.members()?
            .into_iter()
            .map(|member| match member {
                Member::Constant(constant) => Ok(constant),
                Member::Spread(_) => Err(self.not_literal()),
            })
            .collect()
    }
}
