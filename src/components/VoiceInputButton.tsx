import React from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useVoiceInput } from '../hooks/useVoiceInput';

export const VoiceInputButton: React.FC<{
  onTranscript: (text: string) => void;
  label?: string;
}> = ({ onTranscript, label = 'Dictate text' }) => {
  const { isSupported, isListening, toggleListening } = useVoiceInput(onTranscript);
  if (!isSupported) return null;

  return (
    <button
      type="button"
      onClick={toggleListening}
      aria-label={isListening ? 'Stop voice dictation' : label}
      title={isListening ? 'Stop voice dictation' : label}
      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
        isListening
          ? 'bg-rose-600 text-white'
          : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
      }`}
    >
      {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
      <span>{isListening ? 'Listening...' : 'Voice'}</span>
    </button>
  );
};
