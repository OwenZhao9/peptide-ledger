import React from 'react';
import { Check, Download, Share, Smartphone, X } from 'lucide-react';
import { Modal } from './Modal';

interface IosInstallModalProps {
  onClose: () => void;
}

const STEPS = [
  'Tap Download iOS App Profile below.',
  'Open Settings → General → VPN & Device Management.',
  'Select PeptideLedger for iOS and tap Install.',
];

export const IosInstallModal: React.FC<IosInstallModalProps> = ({ onClose }) => (
  <Modal
    onClose={onClose}
    labelledBy="ios-install-title"
    className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
  >
    <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200">
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
          <Smartphone className="w-5 h-5" />
        </span>
        <div>
          <h3 id="ios-install-title" className="text-base font-semibold text-slate-900">
            PeptideLedger for iOS
          </h3>
          <p className="text-xs text-slate-500">Home Screen app for iPhone and iPad</p>
        </div>
      </div>
      <button
        onClick={onClose}
        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
        aria-label="Close"
      >
        <X className="w-5 h-5" />
      </button>
    </div>

    <div className="px-5 py-4 space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {['Works offline', 'Full-screen', 'On-device data'].map((label) => (
          <div
            key={label}
            className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2 py-2.5 text-center text-[11px] font-semibold text-slate-700"
          >
            <Check className="w-3.5 h-3.5 text-teal-600 mx-auto mb-1" />
            {label}
          </div>
        ))}
      </div>

      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
          Install with the iOS app profile
        </h4>
        <ol className="space-y-2">
          {STEPS.map((step, i) => (
            <li key={step} className="flex items-start gap-2.5 text-xs text-slate-700">
              <span className="w-5 h-5 rounded-full bg-slate-900 text-white font-mono-num text-[10px] font-bold flex items-center justify-center shrink-0">
                {i + 1}
              </span>
              <span className="leading-5">{step}</span>
            </li>
          ))}
        </ol>
        <a
          href="/peptideledger.mobileconfig"
          className="mt-3 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Download iOS App Profile
        </a>
      </div>

      <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Share className="w-3.5 h-3.5 text-teal-600" />
          Or add directly from Safari
        </div>
        <p className="text-[11px] leading-5 text-slate-600 mt-1">
          Open peptide-ledger.pages.dev in Safari, tap Share, then Add to Home Screen.
        </p>
      </div>
    </div>
  </Modal>
);

export default IosInstallModal;
