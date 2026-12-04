//! A TypeScript object has one function per name, the JVM may have several: the
//! methods a point's extension can give are one member per name.

use crate::extensions::shape::adapters::Adapter;
use crate::extensions::surface::member::SurfaceMember;
use crate::extensions::surface::Surface;

/// The names an extension may implement, each with the one JVM method it stands for, in the order of the surface.
#[derive(Debug)]
pub(crate) struct Exposed<'s, 'm> {
    pub(crate) members: Vec<&'s SurfaceMember<'m>>,
    /// Names with several abstract overloads, which one function cannot implement.
    pub(crate) ambiguous: Vec<&'m str>,
}

impl<'s, 'm> Exposed<'s, 'm> {
    /// The member a name stands for.
    pub(crate) fn get(&self, name: &str) -> Option<&'s SurfaceMember<'m>> {
        self.members
            .iter()
            .copied()
            .find(|member| member.name == name)
    }
}

/// Picks the method each name stands for: the abstract one, else a current one, else the one with the fewest
/// parameters; the adapter's replaced methods are left out.
pub(crate) fn expose_members<'s, 'm>(
    surface: &'s Surface<'m>,
    adapter: Option<&Adapter>,
) -> Exposed<'s, 'm> {
    let replaced = adapter.map_or(&[][..], |adapter| adapter.replaces);
    let mut groups: Vec<(&'m str, Vec<&'s SurfaceMember<'m>>)> = Vec::new();
    for member in surface
        .members
        .iter()
        .filter(|member| !replaced.contains(&member.name))
    {
        match groups.iter_mut().find(|(name, _)| *name == member.name) {
            Some((_, candidates)) => candidates.push(member),
            None => groups.push((member.name, vec![member])),
        }
    }
    let mut members = Vec::with_capacity(groups.len());
    let mut ambiguous = Vec::new();
    for (name, candidates) in groups {
        let chosen = candidates.iter().copied().min_by(|first, second| {
            second
                .is_abstract
                .cmp(&first.is_abstract)
                .then(first.is_retired.cmp(&second.is_retired))
                .then(first.parameters.len().cmp(&second.parameters.len()))
        });
        if let Some(chosen) = chosen {
            members.push(chosen);
        }
        let is_ambiguous = candidates
            .iter()
            .filter(|candidate| candidate.is_abstract)
            .count()
            > 1;
        if is_ambiguous {
            ambiguous.push(name);
        }
    }
    Exposed { members, ambiguous }
}
