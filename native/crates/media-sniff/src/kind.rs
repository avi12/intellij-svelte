//! The formats the sniffer knows, with their MIME type and extensions.

/// Whether a format is a still picture or a moving one.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MediaClass {
    /// A still picture.
    Image,
    /// A video container.
    Video,
}

/// A format recognised by its content.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MediaKind {
    /// PNG.
    Png,
    /// JPEG.
    Jpeg,
    /// GIF.
    Gif,
    /// WebP.
    Webp,
    /// BMP.
    Bmp,
    /// ICO.
    Ico,
    /// AVIF.
    Avif,
    /// HEIC or HEIF.
    Heic,
    /// TIFF.
    Tiff,
    /// SVG, which is text.
    Svg,
    /// MP4 (ISO base media).
    Mp4,
    /// `QuickTime` MOV.
    Mov,
    /// iTunes M4V.
    M4v,
    /// `WebM`.
    Webm,
    /// Matroska (MKV).
    Matroska,
    /// AVI.
    Avi,
    /// Ogg video.
    Ogg,
}

impl MediaKind {
    /// Every format, in declaration order.
    pub const ALL: [Self; 17] = [
        Self::Png,
        Self::Jpeg,
        Self::Gif,
        Self::Webp,
        Self::Bmp,
        Self::Ico,
        Self::Avif,
        Self::Heic,
        Self::Tiff,
        Self::Svg,
        Self::Mp4,
        Self::Mov,
        Self::M4v,
        Self::Webm,
        Self::Matroska,
        Self::Avi,
        Self::Ogg,
    ];

    /// The extensions that agree with this content, without the dot.
    #[must_use]
    pub const fn accepted_extensions(self) -> &'static [&'static str] {
        self.extensions()
    }

    /// Still picture or video.
    #[must_use]
    pub const fn class(self) -> MediaClass {
        match self {
            Self::Png
            | Self::Jpeg
            | Self::Gif
            | Self::Webp
            | Self::Bmp
            | Self::Ico
            | Self::Avif
            | Self::Heic
            | Self::Tiff
            | Self::Svg => MediaClass::Image,
            Self::Mp4
            | Self::Mov
            | Self::M4v
            | Self::Webm
            | Self::Matroska
            | Self::Avi
            | Self::Ogg => MediaClass::Video,
        }
    }

    /// The MIME type of the format.
    #[must_use]
    pub const fn mime(self) -> &'static str {
        match self {
            Self::Png => "image/png",
            Self::Jpeg => "image/jpeg",
            Self::Gif => "image/gif",
            Self::Webp => "image/webp",
            Self::Bmp => "image/bmp",
            Self::Ico => "image/x-icon",
            Self::Avif => "image/avif",
            Self::Heic => "image/heic",
            Self::Tiff => "image/tiff",
            Self::Svg => "image/svg+xml",
            Self::Mp4 => "video/mp4",
            Self::Mov => "video/quicktime",
            Self::M4v => "video/x-m4v",
            Self::Webm => "video/webm",
            Self::Matroska => "video/x-matroska",
            Self::Avi => "video/x-msvideo",
            Self::Ogg => "video/ogg",
        }
    }

    /// The extension a file of this format should have, without the dot.
    #[must_use]
    pub const fn extension(self) -> &'static str {
        match self {
            Self::Png => "png",
            Self::Jpeg => "jpg",
            Self::Gif => "gif",
            Self::Webp => "webp",
            Self::Bmp => "bmp",
            Self::Ico => "ico",
            Self::Avif => "avif",
            Self::Heic => "heic",
            Self::Tiff => "tiff",
            Self::Svg => "svg",
            Self::Mp4 => "mp4",
            Self::Mov => "mov",
            Self::M4v => "m4v",
            Self::Webm => "webm",
            Self::Matroska => "mkv",
            Self::Avi => "avi",
            Self::Ogg => "ogv",
        }
    }

    /// The extensions that agree with this content. The MP4 family and the two EBML formats
    /// share their container, so any of the family agrees.
    const fn extensions(self) -> &'static [&'static str] {
        match self {
            Self::Png => &["png", "apng"],
            Self::Jpeg => &["jpg", "jpeg", "jpe", "jfif"],
            Self::Gif => &["gif"],
            Self::Webp => &["webp"],
            Self::Bmp => &["bmp", "dib"],
            Self::Ico => &["ico", "cur"],
            Self::Avif => &["avif"],
            Self::Heic => &["heic", "heif"],
            Self::Tiff => &["tif", "tiff"],
            Self::Svg => &["svg", "svgz"],
            Self::Mp4 | Self::Mov | Self::M4v => &["mp4", "mov", "m4v", "3gp", "3g2"],
            Self::Webm | Self::Matroska => &["webm", "mkv"],
            Self::Avi => &["avi"],
            Self::Ogg => &["ogv", "ogg", "ogm"],
        }
    }

    /// Whether `extension` (no dot, any case) fits the content.
    #[must_use]
    pub fn accepts_extension(self, extension: &str) -> bool {
        self.extensions()
            .iter()
            .any(|name| name.eq_ignore_ascii_case(extension))
    }
}
