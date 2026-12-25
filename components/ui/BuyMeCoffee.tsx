const PAGE = "arorigavin";
const GITHUB_REPO = "gavinarori/old-typewritter-for-articles-letters-journals"; // Replace with your repository URL

export function BuyMeCoffee({ className = "" }: { className?: string }) {
  return (
    <div
      className={`absolute bottom-4 right-4 z-20 flex items-center gap-2 ${className}`}
    >
      {PAGE && (
        <a
          href={`https://buymeacoffee.com/${PAGE}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Buy me a coffee"
          className="group inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-neutral-950/80 px-4 py-2.5 text-sm font-medium text-neutral-200 shadow-lg backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-amber-400/50 hover:bg-neutral-900 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            className="h-4 w-4 transition-transform duration-300 group-hover:-rotate-12"
          >
            <path d="M4 8h13v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Z" />
            <path d="M17 10h1a3 3 0 1 1 0 6h-1" />
            <path d="M8 3v2M12 3v2M16 3v2" />
          </svg>
          <span>Buy me a coffee</span>
        </a>
      )}

      <a
        href={`https://github.com/${GITHUB_REPO}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="View GitHub profile"
        className="group inline-flex items-center gap-2 rounded-full border border-white/10 bg-neutral-950/80 px-4 py-2.5 text-sm font-medium text-neutral-200 shadow-lg backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-white/30 hover:bg-neutral-900 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
      >
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className="h-4 w-4 transition-transform duration-300 group-hover:scale-110"
          aria-hidden="true"
        >
          <path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.55.1.76-.24.76-.53v-2.06c-3.1.67-3.75-1.32-3.75-1.32-.5-1.28-1.23-1.62-1.23-1.62-1.01-.69.08-.68.08-.68 1.12.08 1.71 1.15 1.71 1.15.99 1.7 2.6 1.21 3.23.92.1-.72.39-1.21.7-1.49-2.47-.28-5.07-1.24-5.07-5.5 0-1.22.44-2.21 1.15-2.99-.12-.28-.5-1.42.11-2.95 0 0 .94-.3 3.05 1.14a10.6 10.6 0 0 1 5.55 0c2.11-1.44 3.05-1.14 3.05-1.14.61 1.53.23 2.67.11 2.95.72.78 1.15 1.77 1.15 2.99 0 4.27-2.6 5.21-5.08 5.49.4.35.76 1.02.76 2.06V22c0 .29.2.63.76.52A11.1 11.1 0 0 0 12 .9Z" />
        </svg>
        <span>GitHub</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        >
          <path d="M7 17 17 7M7 7h10v10" />
        </svg>
      </a>
    </div>
  );
}