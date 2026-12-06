//! Windows cameras over Media Foundation. The capture thread owns the COM objects from start to
//! end, so none of them crosses threads. The device's frames come as 32-bit RGB through the
//! source reader's own video processor, whatever the camera sends (often MJPEG or YUY2).

use std::slice;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc;
use std::sync::Arc;
use std::thread::{self, JoinHandle};

use napi::Result;
use windows::core::GUID;
use windows::Win32::Media::MediaFoundation::{
    IMFActivate, IMFAttributes, IMFMediaBuffer, IMFMediaSource, IMFSourceReader,
    MFCreateAttributes, MFCreateMediaType, MFCreateSourceReaderFromMediaSource,
    MFEnumDeviceSources, MFMediaType_Video, MFShutdown, MFStartup, MFVideoFormat_RGB32,
    MFSTARTUP_FULL, MF_DEVSOURCE_ATTRIBUTE_FRIENDLY_NAME, MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE,
    MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_GUID,
    MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_SYMBOLIC_LINK, MF_MT_DEFAULT_STRIDE,
    MF_MT_FRAME_SIZE, MF_MT_MAJOR_TYPE, MF_MT_SUBTYPE, MF_SOURCE_READERF_ENDOFSTREAM,
    MF_SOURCE_READER_ENABLE_VIDEO_PROCESSING, MF_SOURCE_READER_FIRST_VIDEO_STREAM, MF_VERSION,
};
use windows::Win32::System::Com::{
    CoInitializeEx, CoTaskMemFree, CoUninitialize, COINIT_MULTITHREADED,
};

use crate::camera::frame::{bgrx_to_rgba, End, Layout, Mailbox};
use crate::camera::{CameraEntry, Size};
use crate::error::ErrorName;

const BYTES_PER_PIXEL: usize = 4;
const HALF_WORD_BITS: u32 = 32;

fn failed(error: impl std::fmt::Display) -> napi::Error {
    ErrorName::NotReadable.error(error)
}

fn video_stream() -> u32 {
    u32::from_ne_bytes(MF_SOURCE_READER_FIRST_VIDEO_STREAM.0.to_ne_bytes())
}

/// Keeps Media Foundation and COM up on the thread that made it, and shuts them down after.
struct Session;

impl Session {
    fn start() -> windows::core::Result<Self> {
        // SAFETY: called once per thread and balanced by `Drop`; the thread owns every object made after it.
        unsafe {
            CoInitializeEx(None, COINIT_MULTITHREADED).ok()?;
            if let Err(error) = MFStartup(MF_VERSION, MFSTARTUP_FULL) {
                CoUninitialize();
                return Err(error);
            }
        }
        Ok(Self)
    }
}

impl Drop for Session {
    fn drop(&mut self) {
        // SAFETY: pairs the calls of `start` on the same thread; the objects made since are dropped before it.
        unsafe {
            drop(MFShutdown());
            CoUninitialize();
        }
    }
}

fn string_of(activate: &IMFActivate, key: &GUID) -> windows::core::Result<String> {
    let mut text = windows::core::PWSTR::null();
    let mut length = 0_u32;
    // SAFETY: both out-parameters are valid for the call; the buffer it allocates is freed below.
    unsafe {
        activate.GetAllocatedString(key, &raw mut text, &raw mut length)?;
        let value = text.to_string();
        CoTaskMemFree(Some(text.as_ptr().cast()));
        Ok(value?)
    }
}

fn video_sources() -> windows::core::Result<Vec<IMFActivate>> {
    let mut attributes: Option<IMFAttributes> = None;
    let mut array: *mut Option<IMFActivate> = std::ptr::null_mut();
    let mut count = 0_u32;
    // SAFETY: the out-parameters are valid; the array it allocates is read for `count` entries and freed.
    unsafe {
        MFCreateAttributes(&raw mut attributes, 1)?;
        let Some(filter) = attributes else {
            return Ok(Vec::new());
        };
        filter.SetGUID(
            &MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE,
            &MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_GUID,
        )?;
        MFEnumDeviceSources(&filter, &raw mut array, &raw mut count)?;
        if array.is_null() {
            return Ok(Vec::new());
        }
        let found = slice::from_raw_parts_mut(array, usize::try_from(count).unwrap_or(0));
        let sources = found.iter_mut().filter_map(Option::take).collect();
        CoTaskMemFree(Some(array.cast_const().cast()));
        Ok(sources)
    }
}

pub(super) fn list() -> Result<Vec<CameraEntry>> {
    let _session = Session::start().map_err(failed)?;
    let sources = video_sources().map_err(failed)?;
    Ok(sources
        .iter()
        .filter_map(|source| {
            Some(CameraEntry {
                id: string_of(
                    source,
                    &MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_SYMBOLIC_LINK,
                )
                .ok()?,
                name: string_of(source, &MF_DEVSOURCE_ATTRIBUTE_FRIENDLY_NAME).ok()?,
            })
        })
        .collect())
}

/// An opened reader and how its pictures lie.
struct Camera {
    reader: IMFSourceReader,
    size: Size,
    is_bottom_up: bool,
}

fn open_reader(id: &str, wanted: Size) -> windows::core::Result<Camera> {
    let source = video_sources()?
        .into_iter()
        .find(|candidate| {
            string_of(
                candidate,
                &MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_SYMBOLIC_LINK,
            )
            .is_ok_and(|link| link == id)
        })
        .ok_or_else(|| windows::core::Error::from(windows::Win32::Foundation::ERROR_NOT_FOUND))?;
    // SAFETY: plain calls on objects this thread owns; the out-parameters are valid for each call.
    unsafe {
        let media: IMFMediaSource = source.ActivateObject()?;
        let mut options: Option<IMFAttributes> = None;
        MFCreateAttributes(&raw mut options, 1)?;
        if let Some(options) = &options {
            options.SetUINT32(&MF_SOURCE_READER_ENABLE_VIDEO_PROCESSING, 1)?;
        }
        let reader = MFCreateSourceReaderFromMediaSource(&media, options.as_ref())?;
        let target = MFCreateMediaType()?;
        target.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Video)?;
        target.SetGUID(&MF_MT_SUBTYPE, &MFVideoFormat_RGB32)?;
        let packed = (u64::from(wanted.width) << HALF_WORD_BITS) | u64::from(wanted.height);
        target.SetUINT64(&MF_MT_FRAME_SIZE, packed)?;
        reader.SetCurrentMediaType(video_stream(), None, &target)?;
        let current = reader.GetCurrentMediaType(video_stream())?;
        let size = current.GetUINT64(&MF_MT_FRAME_SIZE)?;
        // Missing means the format's default, which for RGB is bottom-up
        let stride = current
            .GetUINT32(&MF_MT_DEFAULT_STRIDE)
            .map_or(-1, |bits| i32::from_ne_bytes(bits.to_ne_bytes()));
        Ok(Camera {
            reader,
            size: Size {
                width: u32::try_from(size >> HALF_WORD_BITS).unwrap_or(0),
                height: u32::try_from(size & u64::from(u32::MAX)).unwrap_or(0),
            },
            is_bottom_up: stride < 0,
        })
    }
}

fn picture_of(buffer: &IMFMediaBuffer, camera: &Camera) -> Option<Vec<u8>> {
    let width = usize::try_from(camera.size.width).ok()?;
    let layout = Layout {
        width,
        height: usize::try_from(camera.size.height).ok()?,
        pitch: width.checked_mul(BYTES_PER_PIXEL)?,
        is_bottom_up: camera.is_bottom_up,
    };
    let mut data: *mut u8 = std::ptr::null_mut();
    let mut length = 0_u32;
    // SAFETY: Lock gives `length` readable bytes at `data` until Unlock, and the copy ends before it.
    unsafe {
        buffer
            .Lock(&raw mut data, None, Some(&raw mut length))
            .ok()?;
        let bytes = slice::from_raw_parts(data, usize::try_from(length).ok()?);
        let picture = bgrx_to_rgba(bytes, &layout);
        drop(buffer.Unlock());
        picture
    }
}

/// One `ReadSample`: a picture, nothing yet, or the end of the stream.
enum Read {
    Picture(Vec<u8>),
    Nothing,
    Ended,
}

fn read_once(camera: &Camera) -> windows::core::Result<Read> {
    let mut flags = 0_u32;
    let mut sample = None;
    // SAFETY: the out-parameters are valid for the call; it blocks until a picture or a gap arrives.
    unsafe {
        camera.reader.ReadSample(
            video_stream(),
            0,
            None,
            Some(&raw mut flags),
            None,
            Some(&raw mut sample),
        )?;
    }
    let ended = u32::from_ne_bytes(MF_SOURCE_READERF_ENDOFSTREAM.0.to_ne_bytes());
    let is_ended = flags & ended != 0;
    if is_ended {
        return Ok(Read::Ended);
    }
    let Some(sample) = sample else {
        return Ok(Read::Nothing);
    };
    // SAFETY: a sample this thread just read.
    let buffer = unsafe { sample.ConvertToContiguousBuffer()? };
    Ok(picture_of(&buffer, camera).map_or(Read::Nothing, Read::Picture))
}

fn capture(camera: &Camera, mailbox: &Mailbox, stopped: &AtomicBool) -> End {
    while !stopped.load(Ordering::Acquire) {
        match read_once(camera) {
            Ok(Read::Picture(data)) => mailbox.publish(data),
            Ok(Read::Nothing) => {}
            Ok(Read::Ended) => return End::Failed("the camera stopped".to_owned()),
            Err(error) => return End::Failed(error.to_string()),
        }
    }
    End::Closed
}

/// The thread that reads a camera; stopping joins it, so the camera is free when `stop` returns.
pub(super) struct Capture {
    stopped: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
}

impl Capture {
    pub(super) fn stop(&mut self) {
        self.stopped.store(true, Ordering::Release);
        if let Some(thread) = self.thread.take() {
            // A thread that panicked has dropped what it owned already
            drop(thread.join());
        }
    }
}

impl Drop for Capture {
    fn drop(&mut self) {
        self.stop();
    }
}

pub(super) fn open(id: &str, wanted: Size, mailbox: Arc<Mailbox>) -> Result<(Capture, Size)> {
    let stopped = Arc::new(AtomicBool::new(false));
    let is_stopped = Arc::clone(&stopped);
    let id = id.to_owned();
    let (opened, answer) = mpsc::channel::<std::result::Result<Size, String>>();
    let thread = thread::Builder::new()
        .spawn(move || {
            let opened_camera = Session::start()
                .and_then(|session| open_reader(&id, wanted).map(|camera| (session, camera)));
            let (_session, camera) = match opened_camera {
                Ok(pair) => pair,
                Err(error) => {
                    drop(opened.send(Err(error.to_string())));
                    return;
                }
            };
            drop(opened.send(Ok(camera.size)));
            let end = capture(&camera, &mailbox, &is_stopped);
            // The reader goes before the session that keeps Media Foundation up
            drop(camera);
            mailbox.finish(end);
        })
        .map_err(failed)?;
    let size = match answer.recv() {
        Ok(Ok(size)) => size,
        Ok(Err(reason)) => {
            drop(thread.join());
            return Err(ErrorName::NotFound.error(reason));
        }
        Err(error) => return Err(failed(error)),
    };
    Ok((
        Capture {
            stopped,
            thread: Some(thread),
        },
        size,
    ))
}
