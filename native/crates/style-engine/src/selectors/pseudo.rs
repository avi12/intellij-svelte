//! The pseudo-classes a selector may name without arguments, and what each one's match depends on.

/// A pseudo-class a selector may name without arguments.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SimplePseudo {
    /// `:root`.
    Root,
    /// `:scope`: the root of the `@scope` around the rule, `:root` outside one.
    Scope,
    /// `:defined`: every component is.
    Defined,
    /// `:any-link` and `:link`.
    Link,
    /// `:disabled`.
    Disabled,
    /// `:enabled`.
    Enabled,
    /// `:hover`.
    Hover,
    /// `:active`.
    Active,
    /// `:focus`.
    Focus,
    /// `:checked`.
    Checked,
    /// `:indeterminate`.
    Indeterminate,
    /// `:default`: the button Enter presses.
    Default,
    /// `:focus-visible`: the focus, which in an IDE always shows.
    FocusVisible,
    /// `:focus-within`: the focus is on it or on an element inside it.
    FocusWithin,
    /// `:read-write`: the user can change its text.
    ReadWrite,
    /// `:read-only`.
    ReadOnly,
    /// `:placeholder-shown`.
    PlaceholderShown,
    /// `:required`.
    Required,
    /// `:optional`.
    Optional,
    /// `:valid`.
    Valid,
    /// `:invalid`.
    Invalid,
    /// `:user-valid`: valid, and the user has changed it.
    UserValid,
    /// `:user-invalid`.
    UserInvalid,
    /// `:in-range`.
    InRange,
    /// `:out-of-range`.
    OutOfRange,
    /// `:open`.
    Open,
    /// `:modal`.
    Modal,
    /// `:popover-open`.
    PopoverOpen,
    /// `:first-child`.
    FirstChild,
    /// `:last-child`.
    LastChild,
    /// `:only-child`.
    OnlyChild,
    /// `:first-of-type`.
    FirstOfType,
    /// `:last-of-type`.
    LastOfType,
    /// `:only-of-type`.
    OnlyOfType,
    /// `:empty`: no child element and no text.
    Empty,
    /// One that nothing in an IDE can ever match (`:visited`): it counts for the specificity.
    Never,
}

/// Every simple pseudo-class by name, in the order the error names them.
pub(crate) const SIMPLE_PSEUDOS: [(&str, SimplePseudo); 36] = [
    ("root", SimplePseudo::Root),
    ("scope", SimplePseudo::Scope),
    ("defined", SimplePseudo::Defined),
    ("any-link", SimplePseudo::Link),
    ("link", SimplePseudo::Link),
    ("disabled", SimplePseudo::Disabled),
    ("enabled", SimplePseudo::Enabled),
    ("hover", SimplePseudo::Hover),
    ("active", SimplePseudo::Active),
    ("focus", SimplePseudo::Focus),
    ("focus-visible", SimplePseudo::FocusVisible),
    ("focus-within", SimplePseudo::FocusWithin),
    ("checked", SimplePseudo::Checked),
    ("indeterminate", SimplePseudo::Indeterminate),
    ("default", SimplePseudo::Default),
    ("read-write", SimplePseudo::ReadWrite),
    ("read-only", SimplePseudo::ReadOnly),
    ("placeholder-shown", SimplePseudo::PlaceholderShown),
    ("required", SimplePseudo::Required),
    ("optional", SimplePseudo::Optional),
    ("valid", SimplePseudo::Valid),
    ("invalid", SimplePseudo::Invalid),
    ("user-valid", SimplePseudo::UserValid),
    ("user-invalid", SimplePseudo::UserInvalid),
    ("in-range", SimplePseudo::InRange),
    ("out-of-range", SimplePseudo::OutOfRange),
    ("open", SimplePseudo::Open),
    ("modal", SimplePseudo::Modal),
    ("popover-open", SimplePseudo::PopoverOpen),
    ("first-child", SimplePseudo::FirstChild),
    ("last-child", SimplePseudo::LastChild),
    ("only-child", SimplePseudo::OnlyChild),
    ("first-of-type", SimplePseudo::FirstOfType),
    ("last-of-type", SimplePseudo::LastOfType),
    ("only-of-type", SimplePseudo::OnlyOfType),
    ("empty", SimplePseudo::Empty),
];

/// The attribute that holds an element's own text.
pub(super) const TEXT_ATTRIBUTE: &str = "text";
pub(super) const VALUE_ATTRIBUTE: &str = "value";
pub(super) const SELECTED_ATTRIBUTE: &str = "isSelected";
pub(super) const SELECTED_INDEX_ATTRIBUTE: &str = "selectedIndex";
pub(super) const ENABLED_ATTRIBUTE: &str = "isEnabled";
pub(super) const READ_ONLY_ATTRIBUTE: &str = "isReadOnly";
pub(super) const REQUIRED_ATTRIBUTE: &str = "isRequired";
pub(super) const OPEN_ATTRIBUTE: &str = "isOpen";
pub(super) const DEFAULT_ATTRIBUTE: &str = "isDefault";
pub(super) const INDETERMINATE_ATTRIBUTE: &str = "isIndeterminate";
pub(super) const PLACEHOLDER_ATTRIBUTE: &str = "placeholder";
pub(super) const ERROR_ATTRIBUTE: &str = "error";
pub(super) const LEAST_ATTRIBUTE: &str = "min";
pub(super) const MOST_ATTRIBUTE: &str = "max";
pub(super) const STEP_ATTRIBUTE: &str = "step";

// What says whether the value of a component is one it allows.
const VALIDITY_ATTRIBUTES: &[&str] = &[
    VALUE_ATTRIBUTE,
    SELECTED_ATTRIBUTE,
    SELECTED_INDEX_ATTRIBUTE,
    ENABLED_ATTRIBUTE,
    READ_ONLY_ATTRIBUTE,
    REQUIRED_ATTRIBUTE,
    ERROR_ATTRIBUTE,
    LEAST_ATTRIBUTE,
    MOST_ATTRIBUTE,
    STEP_ATTRIBUTE,
];

impl SimplePseudo {
    /// Whether the host decides it with an event of the pointer or the keyboard.
    pub(super) fn is_host_state(self) -> bool {
        matches!(
            self,
            Self::Hover
                | Self::Active
                | Self::Focus
                | Self::FocusVisible
                | Self::FocusWithin
                | Self::UserValid
                | Self::UserInvalid
        )
    }

    /// Whether the match depends on other elements, so a change elsewhere restyles it.
    pub(super) fn is_relational(self) -> bool {
        matches!(
            self,
            Self::FocusWithin
                | Self::Indeterminate
                | Self::Valid
                | Self::Invalid
                | Self::UserValid
                | Self::UserInvalid
                | Self::FirstChild
                | Self::LastChild
                | Self::OnlyChild
                | Self::FirstOfType
                | Self::LastOfType
                | Self::OnlyOfType
                | Self::Empty
        )
    }

    /// The attributes that decide it, so a change of one restyles the element.
    pub(super) fn attributes(self) -> &'static [&'static str] {
        match self {
            Self::Empty => &[TEXT_ATTRIBUTE],
            Self::Disabled | Self::Enabled => &[ENABLED_ATTRIBUTE],
            Self::Checked => &[SELECTED_ATTRIBUTE, SELECTED_INDEX_ATTRIBUTE],
            Self::Indeterminate => &[INDETERMINATE_ATTRIBUTE, SELECTED_ATTRIBUTE],
            Self::Default => &[DEFAULT_ATTRIBUTE],
            Self::ReadWrite | Self::ReadOnly => &[ENABLED_ATTRIBUTE, READ_ONLY_ATTRIBUTE],
            Self::PlaceholderShown => &[PLACEHOLDER_ATTRIBUTE, VALUE_ATTRIBUTE],
            Self::Required | Self::Optional => &[REQUIRED_ATTRIBUTE],
            Self::Valid | Self::Invalid | Self::UserValid | Self::UserInvalid => {
                VALIDITY_ATTRIBUTES
            }
            Self::InRange | Self::OutOfRange => &[VALUE_ATTRIBUTE, LEAST_ATTRIBUTE, MOST_ATTRIBUTE],
            Self::Open | Self::Modal | Self::PopoverOpen => &[OPEN_ATTRIBUTE],
            Self::Root
            | Self::Scope
            | Self::Defined
            | Self::Link
            | Self::Hover
            | Self::Active
            | Self::Focus
            | Self::FocusVisible
            | Self::FocusWithin
            | Self::FirstChild
            | Self::LastChild
            | Self::OnlyChild
            | Self::FirstOfType
            | Self::LastOfType
            | Self::OnlyOfType
            | Self::Never => &[],
        }
    }
}
