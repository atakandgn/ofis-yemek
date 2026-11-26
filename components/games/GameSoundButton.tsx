import React from "react";
import { Volume2, VolumeX } from "lucide-react";

interface GameSoundButtonProps {
  enabled: boolean;
  onToggle: () => void;
  className?: string;
}

const GameSoundButton: React.FC<GameSoundButtonProps> = ({
  enabled,
  onToggle,
  className = "",
}) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={enabled ? "Oyun sesini kapat" : "Oyun sesini aç"}
    aria-pressed={enabled}
    title={enabled ? "Ses açık" : "Ses kapalı"}
    className={`flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-white/90 text-slate-500 shadow-sm backdrop-blur-sm transition hover:text-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-200 dark:border-white/10 dark:bg-zinc-800/90 dark:text-zinc-400 dark:hover:text-indigo-300 dark:focus:ring-indigo-900 ${className}`}
  >
    {enabled ? (
      <Volume2 className="h-4 w-4" />
    ) : (
      <VolumeX className="h-4 w-4" />
    )}
  </button>
);

export default GameSoundButton;
