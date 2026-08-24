import React, { useState, useRef, useEffect, useCallback } from 'react';
import ReactDOM from 'react-dom';

interface PopConfirmProps {
  title: string;
  description?: string;
  onConfirm: () => void;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'default';
  children: React.ReactElement;
}

const PopConfirm: React.FC<PopConfirmProps> = ({
  title,
  description,
  onConfirm,
  confirmText = 'Evet',
  cancelText = 'Vazgeç',
  variant = 'danger',
  children,
}) => {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<'top' | 'bottom'>('top');
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || !popoverRef.current) return;

    const triggerRect = triggerRef.current.getBoundingClientRect();
    const popoverRect = popoverRef.current.getBoundingClientRect();
    const popoverHeight = popoverRect.height || 140;
    const popoverWidth = popoverRect.width || 288; // w-72 = 18rem = 288px

    const spaceAbove = triggerRect.top;
    const dir = spaceAbove < popoverHeight + 8 ? 'bottom' : 'top';
    setPosition(dir);

    let top: number;
    if (dir === 'top') {
      top = triggerRect.top - popoverHeight - 8 + window.scrollY;
    } else {
      top = triggerRect.bottom + 8 + window.scrollY;
    }

    // Center horizontally on the trigger, clamp to viewport
    let left = triggerRect.left + triggerRect.width / 2 - popoverWidth / 2 + window.scrollX;
    const margin = 8;
    if (left < margin) left = margin;
    if (left + popoverWidth > window.innerWidth - margin) {
      left = window.innerWidth - popoverWidth - margin;
    }

    setCoords({ top, left });
  }, []);

  useEffect(() => {
    if (!open) return;

    // Initial position calc after portal renders
    requestAnimationFrame(() => {
      updatePosition();
      // Focus without scrolling
      confirmRef.current?.focus({ preventScroll: true });
    });

    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open, updatePosition]);

  const confirmRef = useRef<HTMLButtonElement>(null);

  const handleConfirm = () => {
    setOpen(false);
    onConfirm();
  };

  const iconColors = {
    danger: 'text-rose-500',
    warning: 'text-amber-500',
    default: 'text-indigo-500',
  };

  const confirmColors = {
    danger: 'bg-rose-500 hover:bg-rose-600 focus:ring-rose-300 dark:focus:ring-rose-800',
    warning: 'bg-amber-500 hover:bg-amber-600 focus:ring-amber-300 dark:focus:ring-amber-800',
    default: 'bg-indigo-500 hover:bg-indigo-600 focus:ring-indigo-300 dark:focus:ring-indigo-800',
  };

  const icons = {
    danger: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
      </svg>
    ),
    warning: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
      </svg>
    ),
    default: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
      </svg>
    ),
  };

const popoverContent = open
    ? ReactDOM.createPortal(
        <>
          {/* Backdrop for mobile - BURAYA EKLENDİ */}
          <div className="fixed inset-0 z-[9998] sm:hidden popconfirm-content" onClick={() => setOpen(false)} />

          <div
            ref={popoverRef}
            style={{ position: 'absolute', top: coords.top, left: coords.left }}
            /* BURANIN SONUNA EKLENDİ */
            className="z-[9999] w-72 animate-in fade-in slide-in-from-bottom-2 duration-150 popconfirm-content"
          >
            {/* Arrow */}
            <div
              className={`absolute left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-600
                ${position === 'top'
                  ? 'bottom-[-7px] border-b border-r'
                  : 'top-[-7px] border-t border-l'
                }
              `}
            />

            {/* Content */}
            <div className="bg-white dark:bg-zinc-800 rounded-xl shadow-xl border border-slate-200 dark:border-zinc-600 overflow-hidden">
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <div className={`mt-0.5 flex-shrink-0 ${iconColors[variant]}`}>
                    {icons[variant]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-slate-800 dark:text-white leading-tight">
                      {title}
                    </p>
                    {description && (
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
                        {description}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 px-4 pb-3">
                <button
                  onClick={() => setOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300 bg-slate-100 dark:bg-zinc-700 hover:bg-slate-200 dark:hover:bg-zinc-600 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-zinc-500"
                >
                  {cancelText}
                </button>
                <button
                  onClick={handleConfirm}
                  ref={confirmRef}
                  className={`px-3 py-1.5 text-xs font-medium text-white rounded-lg transition-colors focus:outline-none focus:ring-2 ${confirmColors[variant]}`}
                >
                  {confirmText}
                </button>
              </div>
            </div>
          </div>
        </>,
        document.body
      )
    : null;

  return (
    <div className="inline-block" ref={triggerRef}>
      {React.cloneElement(children as React.ReactElement<{ onClick?: (e: React.MouseEvent) => void }>, {
        onClick: (e: React.MouseEvent) => {
          e.stopPropagation();
          setOpen(!open);
        },
      })}
      {popoverContent}
    </div>
  );
};

export default PopConfirm;
