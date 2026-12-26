import React, { useEffect, useRef, ReactNode } from 'react';

interface ModalProps {
  onClose: () => void;
  children: ReactNode;
  className?: string;
  /** "center" for standard dialogs, "sheet" for the mobile bottom-sheet body map. */
  align?: 'center' | 'sheet';
  labelledBy?: string;
}

/**
 * Accessible modal shell: closes on Escape or backdrop click, traps semantics
 * with role="dialog" + aria-modal, and locks background scroll while open.
 */
export const Modal: React.FC<ModalProps> = ({
  onClose,
  children,
  className = '',
  align = 'center',
  labelledBy,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [onClose]);

  const wrapperClasses =
    align === 'sheet'
      ? 'fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-[2px] p-0 sm:p-4'
      : 'fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4';

  return (
    <div
      className={wrapperClasses}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        ref={dialogRef}
        className={`${className} focus:outline-none`}
      >
        {children}
      </div>
    </div>
  );
};
