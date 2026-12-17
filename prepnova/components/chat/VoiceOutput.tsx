"use client";

import { useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";

interface VoiceOutputProps {
  text: string;
}

export function VoiceOutput({ text }: VoiceOutputProps) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const isSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  const toggleSpeech = () => {
    if (!isSupported) return;

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      
      window.speechSynthesis.speak(utterance);
      setIsSpeaking(true);
    }
  };

  if (!isSupported) {
    return null;
  }

  return (
    <Button
      onClick={toggleSpeech}
      variant="ghost"
      size="sm"
      className="h-7 w-7 p-0"
      title={isSpeaking ? "Stop speaking" : "Read aloud"}
    >
      {isSpeaking ? (
        <VolumeX className="h-4 w-4 text-blue-600 animate-pulse" />
      ) : (
        <Volume2 className="h-4 w-4 text-gray-600 dark:text-gray-400" />
      )}
    </Button>
  );
}
