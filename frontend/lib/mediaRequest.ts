// frontend/lib/mediaRequest.ts
// Ensures only one getUserMedia() is in-flight and reuses current stream when possible.

let _inflightRequest: Promise<MediaStream> | null = null;
let _currentStream: MediaStream | null = null;

/**
 * Request media stream. If a request is already in-flight, wait for it.
 * If an existing stream already satisfies the requested tracks, return it.
 *
 * Note: conservative behavior requests both audio+video when either is requested
 * to avoid race conditions with multiple prompts.
 */
export async function requestMedia({ audio = false, video = false } = {}): Promise<MediaStream> {
  // If current stream satisfies request, return it.
  if (_currentStream) {
    const hasAudio = _currentStream.getAudioTracks().length > 0;
    const hasVideo = _currentStream.getVideoTracks().length > 0;
    if ((audio ? hasAudio : true) && (video ? hasVideo : true)) {
      return _currentStream;
    }
  }

  // If there is an inflight request, await it and re-check.
  if (_inflightRequest) {
    try {
      const s = await _inflightRequest;
      const hasAudio = s.getAudioTracks().length > 0;
      const hasVideo = s.getVideoTracks().length > 0;
      if ((audio ? hasAudio : true) && (video ? hasVideo : true)) {
        return s;
      }
      // else fall-through to create a new request for missing tracks
    } catch (err) {
      // previous request failed — allow new request
      console.warn("Previous getUserMedia failed:", err);
      _inflightRequest = null;
    }
  }

  const constraints: MediaStreamConstraints = {
    audio: !!audio || !!video,
    video: !!video || !!audio
  };

  _inflightRequest = navigator.mediaDevices.getUserMedia(constraints)
    .then((stream) => {
      _currentStream = stream;
      _inflightRequest = null;
      return stream;
    })
    .catch((err) => {
      _inflightRequest = null;
      throw err;
    });

  return _inflightRequest;
}

/** Stop & clear current stream */
export function stopCurrentStream(): void {
  if (_currentStream) {
    _currentStream.getTracks().forEach((t) => {
      try { t.stop(); } catch {}
    });
    _currentStream = null;
  }
}

/** Expose current stream if needed */
export function getCurrentStream(): MediaStream | null {
  return _currentStream;
}
