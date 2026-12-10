//! The icon names a component's `icon` prop accepts, from the IDE's own catalogue.

use std::path::Path;

use toolchain::quoted;

use crate::error::Result;
use crate::ide;
use crate::output::Output;

const OUTPUT_FILE: &str = "src/icons/generated/icon-names.ts";
/// What stands around the build number in the header of the generated file.
const HEADER: (&str, &str) = ("catalogue of ", ". Do not edit");

fn render(build: &str, names: &[String]) -> String {
    let lines: Vec<String> = names
        .iter()
        .map(|name| format!("  {}", quoted(name)))
        .collect();
    [
        format!("// Generated from the icon catalogue of {build}. Do not edit: run `bun run gen:icons`."),
        format!("// {} icons the IDE names in code.", names.len()),
        format!(
            "/** Every icon the IDE names in code. */\nexport const ICON_NAMES = [\n{}\n] as const;",
            lines.join(",\n")
        ),
        String::new(),
        "/** An icon of the IDE, named as code names it: `AllIcons.Actions.Copy`. */".to_owned(),
        "export type IconName = (typeof ICON_NAMES)[number];".to_owned(),
        String::new(),
    ]
    .join("\n")
}

pub(crate) fn output(root: &Path, ide_home: Option<&str>) -> Result<Output> {
    let (build, names) = ide::icon_names(root, ide_home, OUTPUT_FILE, HEADER)?;
    Ok(Output {
        path: OUTPUT_FILE,
        text: render(&build, &names),
    })
}
