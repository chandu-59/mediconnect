import React, { useEffect, useRef, useState } from "react";
import { createLogger } from "../../utils/logger";

const log = createLogger("VoiceDictation");

export default function VoiceDictation({
  onFinalText,
  onInterimText,
  onAudioCaptured
}) {
  const [isListening, setIsListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioChunksRef = useRef([]);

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
      stopAudioCapture();
      setIsListening(false);
      if (onInterimText) onInterimText(""); // clear interim
    };

    recognition.onerror = () => {
      stopAudioCapture();
      setIsListening(false);
    };

    return recognition;
  };

  const startAudioCapture = async () => {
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

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        if (!audioChunksRef.current.length) {
          if (onAudioCaptured) onAudioCaptured(null);
          return;
        }

        const mimeType = recorder.mimeType || "audio/webm";
        const ext = mimeType.includes("ogg")
          ? "ogg"
          : mimeType.includes("mp4")
          ? "m4a"
          : "webm";

        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const file = new File([blob], `voice-note-${Date.now()}.${ext}`, {
          type: mimeType,
        });

        if (onAudioCaptured) {
          onAudioCaptured(file);
        }

        audioChunksRef.current = [];
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
    } catch (error) {
      log.error("Audio capture start failed", error);
    }
  };

  const stopAudioCapture = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    mediaRecorderRef.current = null;
  };

  useEffect(() => {
    recognitionRef.current = createRecognition();

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      stopAudioCapture();
    };
  }, []);

  const startListening = async () => {
    if (isListening) return;
    if (onAudioCaptured) onAudioCaptured(null);
    recognitionRef.current = createRecognition();
    recognitionRef.current.start();
    await startAudioCapture();
    setIsListening(true);
  };

  const stopListening = () => {
    if (!recognitionRef.current) return;
    recognitionRef.current.stop();
    stopAudioCapture();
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
