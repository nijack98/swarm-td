import React from 'react';
import { History, X } from 'lucide-react';
import {
  CHANGELOG,
  CURRENT_VERSION,
  ChangelogType,
} from '../config/changelog';

interface ChangelogModalProps {
  inMatch: boolean;
  onClose: () => void;
}

const TYPE_BADGE_STYLES: Record<ChangelogType, string> = {
  Major: 'bg-amber-500/15 border-amber-400/50 text-amber-300',
  Update: 'bg-sky-500/15 border-sky-400/50 text-sky-300',
  Fix: 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300',
};

/**
 * Scrollable dark-themed Update Log modal rendering data-driven release notes from changelog.ts.
 */
export const ChangelogModal: React.FC<ChangelogModalProps> = ({
  inMatch,
  onClose,
}) => {
  return (
    <div
      data-testid="changelog-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#070a0f]/86"
      role="dialog"
      aria-modal="true"
      aria-label="Update Log"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-[#111821] border border-[#2a394b] rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 bg-[#0d131b] border-b border-[#223041] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <History className="w-5 h-5 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-xl font-bold tracking-wide text-slate-100 leading-tight">
                  Update Log
                </h2>
                <span className="font-mono-num text-[11px] font-bold text-sky-300 bg-sky-500/15 border border-sky-400/40 rounded px-2 py-0.5">
                  {CURRENT_VERSION}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Build history and release notes ({CHANGELOG.length} releases)
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-changelog-btn"
            onClick={onClose}
            aria-label="Close Update Log"
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#192431] hover:bg-[#233244] border border-[#2c3d51] text-slate-200 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Build Entries */}
        <div
          data-testid="changelog-scroll-body"
          className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3"
        >
          {CHANGELOG.map((entry, idx) => (
            <section
              key={entry.version}
              data-testid={`changelog-entry-${entry.version}`}
              className={`rounded-lg border p-3.5 sm:p-4 ${
                idx === 0
                  ? 'bg-[#121c27] border-sky-400/45'
                  : 'bg-[#0d141d] border-[#212f40]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono-num text-sm font-bold text-slate-100">
                    {entry.version}
                  </span>
                  <span
                    className={`text-[10px] font-mono-num font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${TYPE_BADGE_STYLES[entry.type]}`}
                  >
                    {entry.type}
                  </span>
                  <span className="text-[10px] font-mono-num uppercase tracking-wider text-slate-400 bg-[#15202d] border border-[#253446] px-1.5 py-0.5 rounded">
                    {entry.stage}
                  </span>
                </div>
                {idx === 0 && (
                  <span className="text-[10px] font-mono-num font-bold uppercase tracking-wider text-sky-300">
                    Current Build
                  </span>
                )}
              </div>

              <h3 className="font-display text-base sm:text-lg font-bold text-slate-100 leading-snug mb-2">
                {entry.title}
              </h3>

              <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed pl-4 list-disc marker:text-slate-500">
                {entry.changes.map((line, lineIdx) => (
                  <li key={lineIdx}>{line}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[#0d131b] border-t border-[#223041] shrink-0">
          <span className="text-xs text-slate-400">
            {inMatch
              ? 'Simulation remains paused when you close the Update Log.'
              : 'Swarmfront Alpha · Newest builds shown first.'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#1d2a3a] hover:bg-[#27384d] border border-[#32465e] text-slate-100 text-xs font-bold uppercase tracking-wider min-h-[38px]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
