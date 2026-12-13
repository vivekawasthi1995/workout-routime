import {Download, PlusSquare, Share, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {usePWAInstall} from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowIOSGuide(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showIOSGuide]);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#232936] bg-[#151921] px-3.5 py-2 text-xs font-semibold text-slate-100 transition-transform hover:border-emerald-500/50 hover:text-white active:scale-[0.98] whitespace-nowrap shrink-0 touch-manipulation"
      >
        <Download className="h-4 w-4 text-emerald-400" aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#232936] bg-[#151921] px-3.5 py-2 text-xs font-semibold text-slate-100 transition-transform hover:border-emerald-500/50 hover:text-white active:scale-[0.98] whitespace-nowrap shrink-0 touch-manipulation"
        >
          <Download className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          <span>Add to Home</span>
        </button>

        {showIOSGuide &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              className="fixed inset-0 z-[100] flex min-h-[100dvh] w-full items-center justify-center bg-black/80 p-4 backdrop-blur-sm pt-safe pb-safe"
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-title"
              onClick={() => setShowIOSGuide(false)}
            >
              <div
                className="w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-[#232936] bg-[#151921] p-6 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-4">
                  <h3 id="ios-install-title" className="text-lg font-bold text-white">
                    Install Core 15 on iOS
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide(false)}
                    aria-label="Close install guide"
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-[#1C222D] hover:text-white touch-manipulation"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Launch fullscreen from your home screen with offline gym access:
                </p>
                <ol className="mt-4 space-y-3 text-sm text-slate-200">
                  <li className="flex items-start gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1C222D] text-emerald-400">
                      <Share className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="pt-0.5">
                      Tap the <strong className="text-white">Share</strong> button in Safari&apos;s
                      toolbar.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1C222D] text-emerald-400">
                      <PlusSquare className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="pt-0.5">
                      Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
                    </span>
                  </li>
                </ol>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="mt-6 flex min-h-[52px] w-full items-center justify-center rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-slate-950 transition-transform active:scale-[0.98] touch-manipulation"
                >
                  Got It
                </button>
              </div>
            </div>,
            document.body,
          )}
      </>
    );
  }

  return null;
}
