import React, { useEffect, useRef, useState } from "react";
import { createLogger } from "../../utils/logger";

const log = createLogger("VoiceDictation");

export default function VoiceDictation({
  onFinalText,
  onInterimText,
  onAudioCaptured,
  resetKey = 0
}) {
  const [isListening, setIsListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const audioMimeRef = useRef("audio/webm");
  const lastResetKeyRef = useRef(resetKey);

  const createRecognition = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSupported(false);
      return null;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let interimTranscript = "";
      let finalTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;

        if (event.results[i].isFinal) {
          finalTranscript += transcript + " ";
        } else {
          interimTranscript += transcript;
        }
      }

      if (onInterimText) {
        onInterimText(interimTranscript);
      }

      if (finalTranscript && onFinalText) {
        onFinalText(finalTranscript.trim());
      }
    };

    recognition.onend = () => {
      pauseAudioCapture();
      setIsListening(false);
      if (onInterimText) onInterimText(""); // clear interim
    };

    recognition.onerror = () => {
      pauseAudioCapture();
      setIsListening(false);
    };

    return recognition;
  };

  // Emits the whole recording so far. Chunks come from one MediaRecorder,
  // so concatenating them in order yields a single playable file.
  const emitAudio = () => {
    if (!audioChunksRef.current.length || !onAudioCaptured) return;

    const mimeType = audioMimeRef.current;
    const ext = mimeType.includes("ogg")
      ? "ogg"
      : mimeType.includes("mp4")
      ? "m4a"
      : "webm";

    const blob = new Blob(audioChunksRef.current, { type: mimeType });
    onAudioCaptured(
      new File([blob], `voice-note-${Date.now()}.${ext}`, { type: mimeType })
    );
  };

  const startAudioCapture = async () => {
    const existing = mediaRecorderRef.current;
    if (existing) {
      if (existing.state === "paused") existing.resume();
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      audioMimeRef.current = recorder.mimeType || "audio/webm";

      recorder.ondataavailable = (event) => {
        if (recorder !== mediaRecorderRef.current) return;
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onpause = () => {
        if (recorder === mediaRecorderRef.current) emitAudio();
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
    } catch (error) {
      log.error("Audio capture start failed", error);
    }
  };

  // Pausing keeps the recording (and the mic stream) so the next start resumes
  // the same file instead of replacing it.
  const pauseAudioCapture = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state !== "recording") return;

    recorder.requestData();
    recorder.pause();
  };

  const releaseAudioCapture = () => {
    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];

    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  useEffect(() => {
    recognitionRef.current = createRecognition();

    return () => {
      releaseAudioCapture();
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  useEffect(() => {
    if (lastResetKeyRef.current === resetKey) return;
    lastResetKeyRef.current = resetKey;

    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    releaseAudioCapture();
    setIsListening(false);
  }, [resetKey]);

  const startListening = async () => {
    if (isListening) return;
    recognitionRef.current = createRecognition();
    recognitionRef.current.start();
    await startAudioCapture();
    setIsListening(true);
  };

  const stopListening = () => {
    if (!recognitionRef.current) return;
    recognitionRef.current.stop();
    pauseAudioCapture();
    setIsListening(false);
  };

  if (!supported) {
    return <div>Voice dictation not supported in this browser.</div>;
  }

  return (
    <div className="voice-dictation-container">
      {isListening ? (
        <button type="button" className="btn btn-danger" onClick={stopListening}>
          ⏹ Stop Recording
        </button>
      ) : (
        <button type="button" className="btn btn-outline-primary" onClick={startListening}>
          🎤 Start Dictation
        </button>
      )}
    </div>
  );
}
