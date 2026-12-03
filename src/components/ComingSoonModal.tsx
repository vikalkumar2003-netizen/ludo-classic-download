import { Globe } from 'lucide-react';
import { motion } from 'motion/react';

interface ComingSoonModalProps {
  onClose: () => void;
  onPlayOffline: () => void;
}

/**
 * Clear, honest notice shown when Online Multiplayer is tapped.
 */
export function ComingSoonModal({ onClose, onPlayOffline }: ComingSoonModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="online-coming-soon-title"
      data-testid="online-coming-soon-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040B1A]/80 px-4"
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 10 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[360px] rounded-2xl border border-[#60A5FA]/40 bg-[#0F2044] p-6 text-center shadow-[0_28px_72px_rgba(2,6,23,0.85)]"
      >
        <div className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1E75E6] text-white shadow-[0_8px_22px_rgba(30,117,230,0.45)]">
          <Globe className="h-7 w-7" aria-hidden="true" />
        </div>

        <h2
          id="online-coming-soon-title"
          data-testid="online-coming-soon-message"
          className="font-display text-lg font-extrabold tracking-wide text-[#FDE68A]"
        >
          Online Multiplayer is coming soon!
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          Enjoy full 2, 3, or 4 player classic matches right now in Offline Pass &amp; Play mode.
        </p>

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            data-testid="coming-soon-offline-btn"
            onClick={onPlayOffline}
            className="min-h-[44px] flex-1 cursor-pointer rounded-xl bg-[#D9A74A] px-3 py-2.5 text-sm font-bold whitespace-nowrap text-[#08132B] transition-colors hover:bg-[#E5B85B]"
          >
            Play Offline
          </button>
          <button
            type="button"
            data-testid="coming-soon-close-btn"
            onClick={onClose}
            className="min-h-[44px] flex-1 cursor-pointer rounded-xl border border-white/20 bg-white/8 px-3 py-2.5 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-white/15"
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>
  );
}
