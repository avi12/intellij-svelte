//! Reads the pseudo-classes that take an argument: selector lists, positions, languages, `:global()`.

use std::sync::Arc;

use crate::javascript::number::js_trim;
use crate::selectors::impossible::class_reason;
use crate::selectors::nth::{positions, Nth, NTH_PSEUDOS};
use crate::selectors::pseudo::SimplePseudo;
use crate::selectors::read::compound::{unknown_class, Draft};
use crate::selectors::read::{Read, SelectorReader};
use crate::selectors::selector::{Combinator, ComplexSelector, Compound, Group};
use crate::syntax::{after_word, marks, split_top, string_text};

const LEFT_TO_RIGHT: &str = "ltr";
const RIGHT_TO_LEFT: &str = "rtl";
const OF_WORD: &str = "of";

fn group(selectors: Vec<ComplexSelector>, relations: Option<Vec<Combinator>>) -> Group {
    Group {
        is_negated: false,
        is_weightless: false,
        selectors: selectors.into(),
        relations,
    }
}

// `2n+1 of .row`: the positions, and the text after ` of `.
fn split_of(argument: &str) -> (&str, Option<&str>) {
    let list = marks(argument)
        .filter(|mark| mark.depth == 0 && mark.byte.is_ascii_whitespace())
        .find_map(|mark| {
            let after = js_trim(argument.get(mark.index..)?);
            after_word(after, OF_WORD).map(|list| (mark.index, list))
        });
    list.map_or((argument, None), |(index, list)| {
        (argument.get(..index).unwrap_or_default(), Some(list))
    })
}

impl SelectorReader<'_> {
    pub(super) fn functional(&mut self, name: &str, argument: &str, draft: &mut Draft) -> Read<()> {
        match name {
            "global" => return self.global(argument, draft),
            "is" | "where" => {
                let selectors = self.inside(|reader| reader.forgiving_list(argument));
                draft.compound.groups.push(Group {
                    is_weightless: name == "where",
                    ..group(selectors, None)
                });
            }
            "not" => {
                let was_negating = std::mem::replace(&mut self.is_negating, true);
                let selectors = self.inside(|reader| reader.list(argument));
                self.is_negating = was_negating;
                draft.compound.groups.push(Group {
                    is_negated: true,
                    ..group(selectors?, None)
                });
            }
            "has" => {
                let (relations, selectors) =
                    self.inside(|reader| reader.relative_list(argument))?;
                draft
                    .compound
                    .groups
                    .push(group(selectors, Some(relations)));
            }
            "lang" => {
                let ranges = split_top(argument, b',')
                    .into_iter()
                    .map(|range| string_text(range).map_or_else(|| range.to_owned(), Into::into))
                    .collect();
                draft.compound.languages.push(ranges);
            }
            "dir" => self.direction(argument, draft)?,
            _ if NTH_PSEUDOS.contains(&name) => {
                let nth = self.nth(name, argument)?;
                draft.compound.nths.push(nth);
            }
            _ => {
                let reason = class_reason(name).ok_or_else(|| unknown_class(name))?;
                self.miss(format!(":{name}() never matches here: {reason}"), draft);
            }
        }

        Ok(())
    }

    // An IDE lays every window out from the left, in every language.
    fn direction(&mut self, argument: &str, draft: &mut Draft) -> Read<()> {
        match argument.to_ascii_lowercase().as_str() {
            LEFT_TO_RIGHT => draft.compound.pseudos.push(SimplePseudo::Defined),
            RIGHT_TO_LEFT => self.miss(
                ":dir(rtl) never matches here: an IDE lays its windows out from the left in every language: use :lang()"
                    .to_owned(),
                draft,
            ),
            _ => return Err(format!(":dir({argument}) takes ltr or rtl")),
        }

        Ok(())
    }

    fn nth(&mut self, name: &str, argument: &str) -> Read<Nth> {
        let is_of_type = name.ends_with("of-type");
        let (written, list) = if is_of_type {
            (argument, None)
        } else {
            split_of(argument)
        };
        let Some((step, offset)) = positions(written) else {
            return Err(format!(
                ":{name}({argument}) is not supported: write odd, even, a number or An+B (\"2n+1\"), and in :nth-child() \"of <selectors>\" after it"
            ));
        };

        let among = list
            .map(|list| self.inside(|reader| reader.list(list)))
            .transpose()?;
        Ok(Nth {
            step,
            offset,
            is_from_end: name.contains("last"),
            is_of_type,
            among: among.map(Arc::from),
        })
    }

    // `:global(.a .b)`: its selector as written, and none of it the component's own.
    fn global(&mut self, argument: &str, draft: &mut Draft) -> Read<()> {
        let mut inner = self.inside(|reader| reader.list(argument))?;
        let is_first = !draft.is_named
            && !draft.has_nesting
            && draft.compound.pseudos.is_empty()
            && draft.compound.groups.is_empty();
        draft.is_from_global |= is_first;
        let is_joining = match inner.as_slice() {
            [only] => is_first || only.compounds.len() == 1,
            _ => false,
        };
        let only = is_joining.then(|| inner.pop()).flatten();
        let Some(ComplexSelector {
            mut compounds,
            combinators,
            ..
        }) = only
        else {
            draft.compound.groups.push(group(inner, None));
            return Ok(());
        };

        if let Some(last) = compounds.pop() {
            draft.before = (compounds, combinators);
            draft.compound.join(last);
        }

        Ok(())
    }
}

impl Compound {
    // Adds what another compound asks of the same element.
    fn join(&mut self, other: Self) {
        self.tag = other.tag.or_else(|| self.tag.take());
        self.ids.extend(other.ids);
        self.classes.extend(other.classes);
        self.pseudos.extend(other.pseudos);
        self.nths.extend(other.nths);
        self.languages.extend(other.languages);
        self.attributes.extend(other.attributes);
        self.groups.extend(other.groups);
        self.pseudo_element = other.pseudo_element.or(self.pseudo_element);
    }
}
