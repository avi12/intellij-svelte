//! Windows video frames over Media Foundation's source reader: it opens the file with whatever
//! decoders the system has (H.264 and HEVC in MP4, MOV and M4V out of the box; VP9 and AV1 with
//! Microsoft's extensions) and its video processor hands the picture over as 32-bit RGB. The
//! decoder owns every COM object for the call, so none crosses a thread.

use std::path::Path;
use std::slice;

use video_frames::{DecodedFrame, FrameDecoder, FrameRequest, RawFrame, VideoInfo};
use windows::core::{GUID, HSTRING};
use windows::Win32::Media::MediaFoundation::{
    IMFAttributes, IMFMediaBuffer, IMFSourceReader, MFCreateAttributes, MFCreateMediaType,
    MFCreateSourceReaderFromURL, MFMediaType_Video, MFVideoFormat_AV1, MFVideoFormat_H264,
    MFVideoFormat_HEVC, MFVideoFormat_RGB32, MFVideoFormat_VP80, MFVideoFormat_VP90,
    MF_MT_DEFAULT_STRIDE, MF_MT_FRAME_SIZE, MF_MT_MAJOR_TYPE, MF_MT_SUBTYPE, MF_PD_DURATION,
    MF_SOURCE_READERF_ENDOFSTREAM, MF_SOURCE_READER_ENABLE_VIDEO_PROCESSING,
    MF_SOURCE_READER_MEDIASOURCE,
};
use windows::Win32::System::Com::StructuredStorage::PROPVARIANT;

use crate::media_foundation::{video_stream, Session};
use crate::pixels::{bgrx_to_rgba, Layout};

const BYTES_PER_PIXEL: usize = 4;
const HALF_WORD_BITS: u32 = 32;
/// Media Foundation counts time in 100 ns ticks.
const TICKS_PER_MILLI: i64 = 10_000;
/// Reads allowed while seeking forward to the asked time, so a damaged file ends.
const MAX_READS: u32 = 400;
const NO_CODEC_NAME: &str = "an unknown codec";

/// Decodes with the OS: Media Foundation here.
pub struct OsDecoder;

fn unreadable(error: &windows::core::Error) -> String {
    format!("Media Foundation cannot open this video ({error}); its codec may not be installed")
}

fn codec_name(subtype: &GUID) -> String {
    let known = [
        (MFVideoFormat_H264, "H.264"),
        (MFVideoFormat_HEVC, "H.265 (HEVC)"),
        (MFVideoFormat_VP80, "VP8"),
        (MFVideoFormat_VP90, "VP9"),
        (MFVideoFormat_AV1, "AV1"),
    ];
    known.iter().find(|(guid, _)| guid == subtype).map_or_else(
        || {
            // A media subtype GUID starts with the codec's four characters
            let tag: String = subtype
                .data1
                .to_le_bytes()
                .iter()
                .filter(|byte| byte.is_ascii_graphic())
                .map(|byte| char::from(*byte))
                .collect();
            if tag.is_empty() {
                NO_CODEC_NAME.to_owned()
            } else {
                tag
            }
        },
        |(_, name)| (*name).to_owned(),
    )
}

fn open(path: &Path) -> windows::core::Result<IMFSourceReader> {
    let url = HSTRING::from(path.as_os_str());
    // SAFETY: plain calls on objects this thread owns; the out-parameter is valid for the call.
    unsafe {
        let mut options: Option<IMFAttributes> = None;
        MFCreateAttributes(&raw mut options, 1)?;
        if let Some(options) = &options {
            options.SetUINT32(&MF_SOURCE_READER_ENABLE_VIDEO_PROCESSING, 1)?;
        }
        MFCreateSourceReaderFromURL(&url, options.as_ref())
    }
}

/// The video's own facts: the codec of the file's stream, its size and its length.
fn describe(reader: &IMFSourceReader) -> VideoInfo {
    // SAFETY: calls on a reader this thread owns.
    unsafe {
        let native = reader.GetNativeMediaType(video_stream(), 0).ok();
        let codec = native
            .as_ref()
            .and_then(|kind| kind.GetGUID(&MF_MT_SUBTYPE).ok())
            .map(|subtype| codec_name(&subtype));
        let size = native
            .as_ref()
            .and_then(|kind| kind.GetUINT64(&MF_MT_FRAME_SIZE).ok())
            .unwrap_or(0);
        let source = u32::from_ne_bytes(MF_SOURCE_READER_MEDIASOURCE.0.to_ne_bytes());
        let duration_millis = reader
            .GetPresentationAttribute(source, &MF_PD_DURATION)
            .ok()
            .and_then(|value| u64::try_from(&value).ok())
            .map(|ticks| ticks / u64::try_from(TICKS_PER_MILLI).unwrap_or(1));
        VideoInfo {
            width: u32::try_from(size >> HALF_WORD_BITS).unwrap_or(0),
            height: u32::try_from(size & u64::from(u32::MAX)).unwrap_or(0),
            duration_millis,
            codec,
        }
    }
}

/// Asks the reader for 32-bit RGB at the video's own size; answers that size and whether the rows
/// run bottom first.
fn ask_for_rgb(reader: &IMFSourceReader) -> windows::core::Result<(u32, u32, bool)> {
    // SAFETY: plain calls on objects this thread owns.
    unsafe {
        let target = MFCreateMediaType()?;
        target.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Video)?;
        target.SetGUID(&MF_MT_SUBTYPE, &MFVideoFormat_RGB32)?;
        reader.SetCurrentMediaType(video_stream(), None, &target)?;
        let current = reader.GetCurrentMediaType(video_stream())?;
        let size = current.GetUINT64(&MF_MT_FRAME_SIZE)?;
        // Missing means the format's default, which for RGB is bottom-up
        let stride = current
            .GetUINT32(&MF_MT_DEFAULT_STRIDE)
            .map_or(-1, |bits| i32::from_ne_bytes(bits.to_ne_bytes()));
        Ok((
            u32::try_from(size >> HALF_WORD_BITS).unwrap_or(0),
            u32::try_from(size & u64::from(u32::MAX)).unwrap_or(0),
            stride < 0,
        ))
    }
}

fn picture_of(buffer: &IMFMediaBuffer, layout: &Layout) -> Option<Vec<u8>> {
    let mut data: *mut u8 = std::ptr::null_mut();
    let mut length = 0_u32;
    // SAFETY: Lock gives `length` readable bytes at `data` until Unlock, and the copy ends before it.
    unsafe {
        buffer
            .Lock(&raw mut data, None, Some(&raw mut length))
            .ok()?;
        let bytes = slice::from_raw_parts(data, usize::try_from(length).ok()?);
        let picture = bgrx_to_rgba(bytes, layout);
        drop(buffer.Unlock());
        picture
    }
}

/// Reads forward until a picture at or after `target` ticks; a seek lands on the keyframe before.
fn read_picture(reader: &IMFSourceReader, layout: &Layout, target: i64) -> Result<Vec<u8>, String> {
    let mut last = None;
    for _ in 0..MAX_READS {
        let mut flags = 0_u32;
        let mut sample = None;
        let mut stamp = 0_i64;
        // SAFETY: the out-parameters are valid for the call; it blocks until a picture or a gap.
        unsafe {
            reader
                .ReadSample(
                    video_stream(),
                    0,
                    None,
                    Some(&raw mut flags),
                    Some(&raw mut stamp),
                    Some(&raw mut sample),
                )
                .map_err(|error| unreadable(&error))?;
        }
        let ended = u32::from_ne_bytes(MF_SOURCE_READERF_ENDOFSTREAM.0.to_ne_bytes());
        let is_ended = flags & ended != 0;
        if let Some(sample) = sample {
            // SAFETY: a sample this thread just read.
            let buffer = unsafe { sample.ConvertToContiguousBuffer() }
                .map_err(|error| unreadable(&error))?;
            last = picture_of(&buffer, layout).or(last);
            let has_reached_target = stamp >= target;
            if has_reached_target {
                break;
            }
        }
        if is_ended {
            break;
        }
    }
    last.ok_or_else(|| "the video has no picture at that time".to_owned())
}

fn decode_frame(path: &Path, request: FrameRequest) -> Result<DecodedFrame, String> {
    let _session = Session::start().map_err(|error| unreadable(&error))?;
    let reader = open(path).map_err(|error| unreadable(&error))?;
    let mut info = describe(&reader);
    let (width, height, is_bottom_up) = ask_for_rgb(&reader).map_err(|error| unreadable(&error))?;
    if !media_sniff::is_within_limits(width, height) {
        return Err(format!(
            "the video is {width}x{height}, beyond what a preview decodes"
        ));
    }
    info.width = width;
    info.height = height;
    let target = i64::try_from(request.at_millis)
        .unwrap_or(i64::MAX)
        .saturating_mul(TICKS_PER_MILLI);
    let is_seek = target > 0;
    if is_seek {
        let position = PROPVARIANT::from(target);
        // SAFETY: a plain call on the reader this thread owns.
        unsafe { reader.SetCurrentPosition(&GUID::zeroed(), &raw const position) }
            .map_err(|error| unreadable(&error))?;
    }
    let width_bytes = usize::try_from(width).map_err(|error| error.to_string())?;
    let layout = Layout {
        width: width_bytes,
        height: usize::try_from(height).map_err(|error| error.to_string())?,
        pitch: width_bytes
            .checked_mul(BYTES_PER_PIXEL)
            .ok_or("the video is too wide")?,
        is_bottom_up,
    };
    let rgba = read_picture(&reader, &layout, target)?;
    Ok(DecodedFrame {
        frame: RawFrame {
            width,
            height,
            rgba,
        },
        info,
    })
}

impl FrameDecoder for OsDecoder {
    fn decode(&self, path: &Path, request: FrameRequest) -> Result<DecodedFrame, String> {
        decode_frame(path, request)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const FIXTURE: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/fixtures/testsrc.mp4");
    const FIXTURE_WIDTH: u32 = 64;
    const FIXTURE_HEIGHT: u32 = 48;
    const SECOND_MILLIS: u64 = 1000;
    const HALF_SECOND_MILLIS: u64 = 500;

    #[test]
    #[ignore = "needs the system's H.264 decoder, which a Windows Server Core image lacks"]
    fn decodes_the_first_frame_and_the_facts_of_a_real_mp4() {
        let decoded = OsDecoder
            .decode(Path::new(FIXTURE), FrameRequest { at_millis: 0 })
            .unwrap();
        assert_eq!(
            (decoded.frame.width, decoded.frame.height),
            (FIXTURE_WIDTH, FIXTURE_HEIGHT)
        );
        assert_eq!(
            decoded.frame.rgba.len(),
            usize::try_from(FIXTURE_WIDTH * FIXTURE_HEIGHT).unwrap() * BYTES_PER_PIXEL
        );
        assert_eq!(decoded.info.codec.as_deref(), Some("H.264"));
        let duration = decoded.info.duration_millis.unwrap();
        assert!(duration.abs_diff(SECOND_MILLIS) <= HALF_SECOND_MILLIS);
    }

    #[test]
    #[ignore = "needs the system's H.264 decoder, which a Windows Server Core image lacks"]
    fn a_seek_gives_another_picture() {
        let first = OsDecoder
            .decode(Path::new(FIXTURE), FrameRequest { at_millis: 0 })
            .unwrap();
        let later = OsDecoder
            .decode(
                Path::new(FIXTURE),
                FrameRequest {
                    at_millis: HALF_SECOND_MILLIS,
                },
            )
            .unwrap();
        assert_ne!(first.frame.rgba, later.frame.rgba);
    }
}
