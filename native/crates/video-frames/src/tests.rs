use std::fs;
use std::path::Path;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use std::time::{Duration, SystemTime};

use media_sniff::MediaKind;

use crate::cache::{Cache, Key, MAX_ENTRIES};
use crate::{
    DecodedFrame, FrameDecoder, FrameRequest, PreviewError, Previews, RawFrame, VideoInfo,
};

const MP4_HEAD: &[u8] = b"\0\0\0\x14ftypisom\0\0\0\0isom";
const PNG_HEAD: [u8; 8] = [0x89, b'P', b'N', b'G', 13, 10, 26, 10];
const FRAME_SIDE: u32 = 64;
const THUMB_EDGE: u32 = 16;
const DURATION: u64 = 3_000;
const BYTES_PER_PIXEL: u32 = 4;
const GREY: u8 = 0x80;
const PNG_BYTES: usize = 1024;
const INSERTS: u64 = 300;
const FUTURE: Duration = Duration::from_secs(60);
const LATER: u64 = 500;
const WEBM_HEAD: [u8; 5] = [0x1a, 0x45, 0xdf, 0xa3, 0x9f];

struct Fake {
    calls: Arc<AtomicUsize>,
    side: u32,
}

impl FrameDecoder for Fake {
    fn decode(&self, _path: &Path, request: FrameRequest) -> Result<DecodedFrame, String> {
        self.calls.fetch_add(1, Ordering::SeqCst);
        let is_past_the_end = request.at_millis > DURATION;
        if is_past_the_end {
            return Err("the time is past the end of the video".to_owned());
        }
        let pixels = usize::try_from(self.side * self.side * BYTES_PER_PIXEL).unwrap();
        Ok(DecodedFrame {
            frame: RawFrame {
                width: self.side,
                height: self.side,
                rgba: vec![GREY; pixels],
            },
            info: VideoInfo {
                width: self.side,
                height: self.side,
                duration_millis: Some(DURATION),
                codec: Some("H.264".to_owned()),
            },
        })
    }
}

fn previews(side: u32) -> (Previews<Fake>, Arc<AtomicUsize>) {
    let calls = Arc::new(AtomicUsize::new(0));
    let fake = Fake {
        calls: Arc::clone(&calls),
        side,
    };
    (Previews::new(fake), calls)
}

fn write(directory: &Path, name: &str, bytes: &[u8]) -> std::path::PathBuf {
    let path = directory.join(name);
    fs::write(&path, bytes).unwrap();
    path
}

#[test]
fn makes_a_thumbnail_no_larger_than_the_edge() {
    let directory = tempfile::tempdir().unwrap();
    let path = write(directory.path(), "intro.mp4", MP4_HEAD);
    let (previews, _) = previews(FRAME_SIDE);
    let preview = previews.preview(&path, 0, THUMB_EDGE).unwrap();
    assert_eq!((preview.width, preview.height), (THUMB_EDGE, THUMB_EDGE));
    assert!(preview.png.starts_with(&PNG_HEAD));
    assert_eq!(preview.info.duration_millis, Some(DURATION));
    assert_eq!(preview.info.codec.as_deref(), Some("H.264"));
    assert_eq!(preview.mismatch, None);
}

#[test]
fn decodes_once_for_the_same_file_time_and_edge() {
    let directory = tempfile::tempdir().unwrap();
    let path = write(directory.path(), "intro.mp4", MP4_HEAD);
    let (previews, calls) = previews(FRAME_SIDE);
    previews.preview(&path, 0, THUMB_EDGE).unwrap();
    previews.preview(&path, 0, THUMB_EDGE).unwrap();
    assert_eq!(calls.load(Ordering::SeqCst), 1);
    previews.preview(&path, 1, THUMB_EDGE).unwrap();
    assert_eq!(calls.load(Ordering::SeqCst), 2);
}

#[test]
fn an_edit_of_the_file_decodes_again() {
    let directory = tempfile::tempdir().unwrap();
    let path = write(directory.path(), "intro.mp4", MP4_HEAD);
    let (previews, calls) = previews(FRAME_SIDE);
    previews.preview(&path, 0, THUMB_EDGE).unwrap();
    let file = fs::File::options().write(true).open(&path).unwrap();
    file.set_modified(SystemTime::now() + FUTURE).unwrap();
    previews.preview(&path, 0, THUMB_EDGE).unwrap();
    assert_eq!(calls.load(Ordering::SeqCst), 2);
}

#[test]
fn a_file_that_is_no_video_is_never_decoded() {
    let directory = tempfile::tempdir().unwrap();
    let (previews, calls) = previews(FRAME_SIDE);
    let text = write(directory.path(), "fake.mp4", b"not a movie");
    let empty = write(directory.path(), "empty.webm", b"");
    let picture = write(directory.path(), "photo.mp4", &PNG_HEAD);
    assert!(matches!(
        previews.preview(&text, 0, THUMB_EDGE),
        Err(PreviewError::NotVideo { found: None, .. })
    ));
    assert!(matches!(
        previews.preview(&empty, 0, THUMB_EDGE),
        Err(PreviewError::NotVideo { found: None, .. })
    ));
    let error = previews.preview(&picture, 0, THUMB_EDGE).unwrap_err();
    assert!(matches!(
        error,
        PreviewError::NotVideo {
            found: Some(MediaKind::Png),
            ..
        }
    ));
    assert!(error.to_string().contains("photo.mp4"));
    assert_eq!(calls.load(Ordering::SeqCst), 0);
}

#[test]
fn follows_the_content_and_reports_the_wrong_extension() {
    let directory = tempfile::tempdir().unwrap();
    let mut webm = WEBM_HEAD.to_vec();
    webm.extend_from_slice(b"webm");
    let path = write(directory.path(), "clip.mp4", &webm);
    let (previews, _) = previews(FRAME_SIDE);
    let preview = previews.preview(&path, 0, THUMB_EDGE).unwrap();
    assert_eq!(preview.mismatch.unwrap().expected, "webm");
}

#[test]
fn names_the_file_when_it_is_missing_or_undecodable() {
    let directory = tempfile::tempdir().unwrap();
    let (previews, _) = previews(FRAME_SIDE);
    let missing = directory.path().join("gone.mp4");
    let error = previews.preview(&missing, 0, THUMB_EDGE).unwrap_err();
    assert!(matches!(error, PreviewError::Unreadable { .. }));
    assert!(error.to_string().contains("gone.mp4"));
    let path = write(directory.path(), "intro.mp4", MP4_HEAD);
    let error = previews
        .preview(&path, DURATION + 1, THUMB_EDGE)
        .unwrap_err();
    assert!(error.to_string().contains("intro.mp4"));
    assert!(error.to_string().contains("past the end"));
}

#[test]
fn refuses_a_picture_beyond_the_limits() {
    let directory = tempfile::tempdir().unwrap();
    let path = write(directory.path(), "huge.mp4", MP4_HEAD);
    let (previews, _) = previews(media_sniff::MAX_DIMENSION + 1);
    let error = previews.preview(&path, 0, THUMB_EDGE).unwrap_err();
    assert!(matches!(error, PreviewError::TooLarge { .. }));
}

#[test]
fn the_cache_stays_bounded() {
    let cache = Cache::default();
    for i_at in 0..INSERTS {
        let key = Key {
            path: "a.mp4".into(),
            modified: None,
            bytes: 0,
            at_millis: i_at,
            edge: THUMB_EDGE,
        };
        let preview = crate::Preview {
            png: vec![0; PNG_BYTES],
            width: 1,
            height: 1,
            info: VideoInfo::default(),
            mismatch: None,
        };
        cache.insert(key, Arc::new(preview));
    }
    assert!(cache.len() <= MAX_ENTRIES);
    assert!(cache.len() > 1);
}

fn cached_key(path: &str, bytes: u64, at_millis: u64) -> Key {
    Key {
        path: path.into(),
        modified: None,
        bytes,
        at_millis,
        edge: THUMB_EDGE,
    }
}

fn cached_preview() -> Arc<crate::Preview> {
    Arc::new(crate::Preview {
        png: vec![0; PNG_BYTES],
        width: 1,
        height: 1,
        info: VideoInfo::default(),
        mismatch: None,
    })
}

#[test]
fn a_changed_file_loses_every_picture_of_its_old_content() {
    let cache = Cache::default();
    cache.insert(cached_key("a.mp4", 1, 0), cached_preview());
    cache.insert(cached_key("a.mp4", 1, LATER), cached_preview());
    cache.insert(cached_key("b.mp4", 1, 0), cached_preview());
    assert_eq!(cache.len(), 3);
    // The same file at another size is another content: its old pictures go, the other file's stay
    cache.insert(cached_key("a.mp4", 2, 0), cached_preview());
    assert_eq!(cache.len(), 2);
    assert!(cache.get(&cached_key("a.mp4", 1, 0)).is_none());
    assert!(cache.get(&cached_key("a.mp4", 1, LATER)).is_none());
    assert!(cache.get(&cached_key("a.mp4", 2, 0)).is_some());
    assert!(cache.get(&cached_key("b.mp4", 1, 0)).is_some());
    // Another picture of the same content joins it
    cache.insert(cached_key("a.mp4", 2, LATER), cached_preview());
    assert_eq!(cache.len(), 3);
}
