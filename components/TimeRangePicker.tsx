import React, { useState, useRef, useEffect } from 'react';

interface TimeRangePickerProps {
  startTime: string;
  endTime: string;
  onStartChange: (time: string) => void;
  onEndChange: (time: string) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i.toString().padStart(2, '0'));
const MINUTES = ['00', '15', '30', '45'];

interface TimePickerDropdownProps {
  value: string;
  onChange: (time: string) => void;
  label: string;
  icon: React.ReactNode;
}

const TimePickerDropdown: React.FC<TimePickerDropdownProps> = ({ value, onChange, label, icon }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const hoursRef = useRef<HTMLDivElement>(null);
  const [selectedHour, setSelectedHour] = useState(value.split(':')[0] || '09');
  const [selectedMinute, setSelectedMinute] = useState(value.split(':')[1] || '00');

  useEffect(() => {
    const h = value.split(':')[0] || '09';
    const m = value.split(':')[1] || '00';
    setSelectedHour(h);
    // Snap to nearest quarter
    const mNum = parseInt(m);
    if (mNum <= 7) setSelectedMinute('00');
    else if (mNum <= 22) setSelectedMinute('15');
    else if (mNum <= 37) setSelectedMinute('30');
    else if (mNum <= 52) setSelectedMinute('45');
    else setSelectedMinute('00');
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  // Scroll to selected hour when opened
  useEffect(() => {
    if (open && hoursRef.current) {
      const selected = hoursRef.current.querySelector('[data-selected="true"]');
      if (selected) {
        selected.scrollIntoView({ block: 'center', behavior: 'instant' });
      }
    }
  }, [open]);

  const handleSelect = (hour: string, minute: string) => {
    setSelectedHour(hour);
    setSelectedMinute(minute);
    onChange(`${hour}:${minute}`);
    setOpen(false);
  };

  const displayTime = value || '00:00';
  const hour12 = parseInt(displayTime.split(':')[0]);
  const isPM = hour12 >= 12;
  const period = isPM ? 'ÖS' : 'ÖÖ';

  return (
    <div className="relative" ref={ref}>
      <label className="block text-sm font-bold text-slate-700 dark:text-zinc-300 mb-2">
        {label}
      </label>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center gap-3 px-4 py-3.5 bg-slate-50 dark:bg-zinc-700 border rounded-xl outline-none transition-all text-left ${
          open
            ? 'border-indigo-500 ring-2 ring-indigo-500/20'
            : 'border-slate-200 dark:border-zinc-600 hover:border-slate-300 dark:hover:border-zinc-500'
        }`}
      >
        <div className="flex-shrink-0 w-9 h-9 rounded-lg bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
          {icon}
        </div>
        <div className="flex-1">
          <span className="text-2xl font-bold text-slate-800 dark:text-white tracking-tight tabular-nums">
            {displayTime}
          </span>
        </div>
        <span className={`text-xs font-bold px-2 py-1 rounded-md ${
          isPM
            ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400'
            : 'bg-sky-100 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400'
        }`}>
          {period}
        </span>
        <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 text-slate-400 dark:text-zinc-500 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-50 mt-2 w-full bg-white dark:bg-zinc-800 rounded-xl shadow-2xl border border-slate-200 dark:border-zinc-600 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="flex">
            {/* Hours column */}
            <div className="flex-1 border-r border-slate-100 dark:border-zinc-700">
              <div className="px-3 py-2 border-b border-slate-100 dark:border-zinc-700">
                <span className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Saat</span>
              </div>
              <div ref={hoursRef} className="h-52 overflow-y-auto scrollbar-thin">
                {HOURS.map((h) => (
                  <button
                    key={h}
                    data-selected={h === selectedHour}
                    onClick={() => handleSelect(h, selectedMinute)}
                    className={`w-full px-3 py-2 text-sm font-medium text-center transition-colors ${
                      h === selectedHour
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 dark:text-zinc-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/20'
                    }`}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>

            {/* Minutes column */}
            <div className="flex-1">
              <div className="px-3 py-2 border-b border-slate-100 dark:border-zinc-700">
                <span className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Dakika</span>
              </div>
              <div className="h-52 overflow-y-auto">
                {MINUTES.map((m) => (
                  <button
                    key={m}
                    onClick={() => handleSelect(selectedHour, m)}
                    className={`w-full px-3 py-2 text-sm font-medium text-center transition-colors ${
                      m === selectedMinute
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 dark:text-zinc-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/20'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quick select */}
          <div className="px-3 py-2.5 border-t border-slate-100 dark:border-zinc-700 bg-slate-50/50 dark:bg-zinc-800/50">
            <div className="flex flex-wrap gap-1.5">
              {['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00'].map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    const [h, m] = t.split(':');
                    handleSelect(h, m);
                  }}
                  className={`px-2 py-1 text-[11px] font-bold rounded-md transition-colors ${
                    value === t
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-zinc-700 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-600 hover:border-indigo-300 dark:hover:border-indigo-500'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const TimeRangePicker: React.FC<TimeRangePickerProps> = ({
  startTime,
  endTime,
  onStartChange,
  onEndChange,
}) => {
  // Calculate duration
  const calcDuration = () => {
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    const startMin = sh * 60 + sm;
    const endMin = eh * 60 + em;
    const diff = endMin - startMin;
    if (diff <= 0) return null;
    const hours = Math.floor(diff / 60);
    const mins = diff % 60;
    if (hours > 0 && mins > 0) return `${hours} saat ${mins} dk`;
    if (hours > 0) return `${hours} saat`;
    return `${mins} dk`;
  };

  const duration = calcDuration();
  const isValid = (() => {
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    return eh * 60 + em > sh * 60 + sm;
  })();

  // Visual timeline
  const getTimelinePercent = (time: string) => {
    const [h, m] = time.split(':').map(Number);
    const totalMin = h * 60 + m;
    // Show 06:00 - 18:00 range (720 min)
    const start = 6 * 60;
    const end = 18 * 60;
    return Math.max(0, Math.min(100, ((totalMin - start) / (end - start)) * 100));
  };

  const startPercent = getTimelinePercent(startTime);
  const endPercent = getTimelinePercent(endTime);

  return (
    <div className="space-y-5">
      {/* Time Pickers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <TimePickerDropdown
          value={startTime}
          onChange={onStartChange}
          label="Sipariş Başlangıç Saati"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        />
        <TimePickerDropdown
          value={endTime}
          onChange={onEndChange}
          label="Sipariş Bitiş Saati"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        />
      </div>

      {/* Visual Timeline */}
      <div className="p-4 bg-slate-50 dark:bg-zinc-700/30 rounded-xl">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold text-slate-500 dark:text-zinc-400">Sipariş Zaman Aralığı</span>
          {duration && (
            <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${
              isValid
                ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400'
                : 'bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400'
            }`}>
              {isValid ? `⏱ ${duration}` : 'Geçersiz aralık'}
            </span>
          )}
        </div>

        {/* Timeline bar */}
        <div className="relative">
          <div className="flex justify-between text-[10px] text-slate-400 dark:text-zinc-500 mb-1.5 font-medium">
            {['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00'].map(t => (
              <span key={t}>{t}</span>
            ))}
          </div>
          <div className="relative h-8 bg-slate-200 dark:bg-zinc-600 rounded-lg overflow-hidden">
            {/* Active range */}
            {isValid && (
              <div
                className="absolute top-0 bottom-0 bg-gradient-to-r from-indigo-500 to-violet-500 rounded-lg transition-all duration-300"
                style={{
                  left: `${startPercent}%`,
                  width: `${Math.max(0, endPercent - startPercent)}%`,
                }}
              />
            )}
            {/* Start marker */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-indigo-700 dark:bg-indigo-300 transition-all duration-300"
              style={{ left: `${startPercent}%` }}
            >
              <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                {startTime}
              </div>
            </div>
            {/* End marker */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-violet-700 dark:bg-violet-300 transition-all duration-300"
              style={{ left: `${endPercent}%` }}
            >
              <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-bold text-violet-600 dark:text-violet-400 whitespace-nowrap">
                {endTime}
              </div>
            </div>
          </div>
        </div>

        {!isValid && (
          <p className="text-xs text-rose-500 dark:text-rose-400 mt-2 flex items-center gap-1">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            Bitiş saati başlangıçtan sonra olmalıdır
          </p>
        )}
      </div>
    </div>
  );
};

export default TimeRangePicker;
