//! Where Media Foundation is absent: an `ffmpeg` and `ffprobe` on the path, when the machine has
//! them. Nothing is bundled. Without them the preview says so in a sentence and the editor shows
//! its generic video icon. The path is an argument after `-i`, never a shell string.

use std::path::Path;
use std::process::{Command, Stdio};

use image::ImageFormat;
use video_frames::{DecodedFrame, FrameDecoder, FrameRequest, RawFrame, VideoInfo};

const MILLIS_PER_SECOND: f64 = 1000.0;
const MISSING: &str = "no video decoder is installed; install ffmpeg (it must be on the PATH) to preview videos on this system";

/// Decodes with an `ffmpeg` on the PATH.
pub struct OsDecoder;

fn tool(name: &str, arguments: &[&str]) -> Result<Vec<u8>, String> {
    let output = Command::new(name)
        .args(arguments)
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
        .map_err(|_| MISSING.to_owned())?;
    if output.status.success() {
        return Ok(output.stdout);
    }
    Err(format!(
        "{name} could not read this video; its codec may be unsupported"
    ))
}

fn probe(path: &str) -> VideoInfo {
    let arguments = [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "format=duration:stream=width,height,codec_name",
        "-of",
        "default=noprint_wrappers=1",
        path,
    ];
    let text = match tool("ffprobe", &arguments) {
        Ok(bytes) => String::from_utf8_lossy(&bytes).into_owned(),
        Err(_) => String::new(),
    };
    let mut info = VideoInfo::default();
    for line in text.lines() {
        let Some((key, value)) = line.split_once('=') else {
            continue;
        };
        match key {
            "width" => info.width = value.parse().unwrap_or(0),
            "height" => info.height = value.parse().unwrap_or(0),
            "codec_name" => info.codec = Some(value.to_owned()),
            "duration" => info.duration_millis = seconds_to_millis(value),
            _ => {}
        }
    }
    info
}

fn seconds_to_millis(seconds: &str) -> Option<u64> {
    let value: f64 = seconds.parse().ok()?;
    let is_usable = value.is_finite() && value >= 0.0;
    if !is_usable {
        return None;
    }
    format!("{:.0}", value * MILLIS_PER_SECOND).parse().ok()
}

impl FrameDecoder for OsDecoder {
    fn decode(&self, path: &Path, request: FrameRequest) -> Result<DecodedFrame, String> {
        let text = path.to_str().ok_or("the path is not valid text")?;
        let seconds = format!(
            "{:.3}",
            f64::from(u32::try_from(request.at_millis).unwrap_or(u32::MAX)) / MILLIS_PER_SECOND
        );
        let png = tool(
            "ffmpeg",
            &[
                "-nostdin",
                "-v",
                "error",
                "-ss",
                &seconds,
                "-i",
                text,
                "-frames:v",
                "1",
                "-f",
                "image2pipe",
                "-c:v",
                "png",
                "-",
            ],
        )?;
        let image = image::load_from_memory_with_format(&png, ImageFormat::Png)
            .map_err(|_| "ffmpeg gave no picture at that time".to_owned())?
            .into_rgba8();
        let (width, height) = image.dimensions();
        let mut info = probe(text);
        info.width = width;
        info.height = height;
        Ok(DecodedFrame {
            frame: RawFrame {
                width,
                height,
                rgba: image.into_raw(),
            },
            info,
        })
    }
}
