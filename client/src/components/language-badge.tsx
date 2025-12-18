import { clsx } from "clsx";

const langColors: Record<string, string> = {
  nodejs: "bg-green-500/10 text-green-500 border-green-500/20",
  python: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  go: "bg-cyan-500/10 text-cyan-500 border-cyan-500/20",
  cpp: "bg-red-500/10 text-red-500 border-red-500/20",
  java: "bg-orange-500/10 text-orange-500 border-orange-500/20",
};

export function LanguageBadge({ lang }: { lang: string }) {
  const style = langColors[lang] || "bg-gray-500/10 text-gray-500 border-gray-500/20";
  
  return (
    <span className={clsx(
      "px-2.5 py-0.5 rounded-full text-xs font-medium border font-mono uppercase tracking-wider",
      style
    )}>
      {lang}
    </span>
  );
}
