//! Base types whose methods hand back an object of the IDE that TypeScript
//! cannot make (a status bar widget, a commit check). Each gets an adapter: the
//! generated class builds the object from a runtime class of the host, and the
//! extension answers a few plain questions in its place.

use crate::extensions::shape::{Shape, ShapeKind};

/// A method the extension implements in place of the ones the adapter replaces.
#[derive(Debug)]
pub(crate) struct AdapterMethod {
    pub(crate) name: &'static str,
    /// The parameters as TypeScript, `project: Handle<"...">`.
    pub(crate) parameters: &'static str,
    /// What it returns, as TypeScript, without the promise.
    pub(crate) result: &'static str,
    kind: ShapeKind,
    is_nullable: bool,
    pub(crate) is_required: bool,
}

impl AdapterMethod {
    /// The shape of the answer.
    pub(crate) fn shape(&self) -> Shape {
        Shape::plain(self.kind, self.is_nullable)
    }
}

/// What one base type's adapter replaces, asks of the extension, and adds to the generated class.
#[derive(Debug)]
pub(crate) struct Adapter {
    base_type: &'static str,
    /// Names of the base type's methods the adapter implements itself.
    pub(crate) replaces: &'static [&'static str],
    pub(crate) methods: &'static [AdapterMethod],
    members: fn(&str, Option<&str>) -> Vec<String>,
}

impl Adapter {
    /// Kotlin members of the generated class, given the extension's id and the marker the class has, which the
    /// platform looks for on an object of the class too.
    pub(crate) fn members(&self, extension_id: &str, marker: Option<&str>) -> Vec<String> {
        (self.members)(extension_id, marker)
    }

    /// Whether the adapter asks for a method of the name.
    pub(crate) fn has_method(&self, name: &str) -> bool {
        self.methods.iter().any(|method| method.name == name)
    }
}

const PROJECT: &str = "project: Handle<\"com.intellij.openapi.project.Project\">";
const CURATED: &str = "com.avi12.intellijsvelte.shims.curated";

fn status_bar_members(id: &str, _marker: Option<&str>) -> Vec<String> {
    vec![
        "  override fun createWidget(p0: com.intellij.openapi.project.Project): com.intellij.openapi.wm.StatusBarWidget =".to_owned(),
        format!("    {CURATED}.TextStatusBarWidget(p0, getId(), \"{id}\")"),
        "  override fun createWidget(".to_owned(),
        "    p0: com.intellij.openapi.project.Project,".to_owned(),
        "    p1: kotlinx.coroutines.CoroutineScope".to_owned(),
        "  ): com.intellij.openapi.wm.StatusBarWidget = createWidget(p0)".to_owned(),
    ]
}

/// The platform asks every factory, and passes over a handler without the marker where there is no index.
fn checkin_members(id: &str, marker: Option<&str>) -> Vec<String> {
    let made = format!("{CURATED}.NodeCheckinHandler(p0, \"{id}\")");
    let handler = match marker {
        Some(marker) => format!("object : {made}, {marker} {{}}"),
        None => made,
    };
    vec![
        "  override fun createHandler(".to_owned(),
        "    p0: com.intellij.openapi.vcs.CheckinProjectPanel,".to_owned(),
        "    p1: com.intellij.openapi.vcs.changes.CommitContext".to_owned(),
        format!("  ): com.intellij.openapi.vcs.checkin.CheckinHandler = {handler}"),
    ]
}

/// The adapters, by the base type they are for.
static ADAPTERS: [Adapter; 2] = [
    Adapter {
        base_type: "com.intellij.openapi.wm.StatusBarWidgetFactory",
        replaces: &["createWidget"],
        methods: &[
            AdapterMethod {
                name: "widgetText",
                parameters: PROJECT,
                result: "string",
                kind: ShapeKind::String,
                is_nullable: false,
                is_required: true,
            },
            AdapterMethod {
                name: "widgetTooltip",
                parameters: PROJECT,
                result: "string | null",
                kind: ShapeKind::String,
                is_nullable: true,
                is_required: false,
            },
        ],
        members: status_bar_members,
    },
    Adapter {
        base_type: "com.intellij.openapi.vcs.checkin.CheckinHandlerFactory",
        replaces: &["createHandler"],
        methods: &[AdapterMethod {
            name: "beforeCheckin",
            parameters: "commit: { readonly commitMessage: string; readonly name: string; readonly basePath: string | null }",
            result: "string | null",
            kind: ShapeKind::String,
            is_nullable: true,
            is_required: true,
        }],
        members: checkin_members,
    },
];

/// The adapter of a base type, when it has one.
pub(crate) fn adapter_for(base_type: &str) -> Option<&'static Adapter> {
    ADAPTERS
        .iter()
        .find(|adapter| adapter.base_type == base_type)
}
