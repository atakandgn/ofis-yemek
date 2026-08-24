import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";

/* ─────────────────────────────────────────────
   Custom Input
   ───────────────────────────────────────────── */

interface InputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "size"
> {
  label?: string;
  icon?: React.ReactNode;
  hint?: string;
  error?: string;
  size?: "sm" | "md" | "lg";
}

export const Input: React.FC<InputProps> = ({
  label,
  icon,
  hint,
  error,
  size = "md",
  className = "",
  id,
  ...props
}) => {
  const inputId = id || `input-${Math.random().toString(36).slice(2, 9)}`;
  const [focused, setFocused] = useState(false);

  const sizeClasses = {
    sm: "px-3 py-2 text-sm rounded-lg",
    md: "px-4 py-3 text-sm rounded-xl",
    lg: "px-4 py-3.5 text-base rounded-xl",
  };

  return (
    <div className="group">
      {label && (
        <label
          htmlFor={inputId}
          className={`block text-sm font-bold mb-2 transition-colors ${
            error
              ? "text-rose-600 dark:text-rose-400"
              : focused
                ? "text-indigo-600 dark:text-indigo-400"
                : "text-slate-700 dark:text-zinc-300"
          }`}
        >
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <div
            className={`absolute left-3 top-1/2 -translate-y-1/2 transition-colors ${
              error
                ? "text-rose-400 dark:text-rose-500"
                : focused
                  ? "text-indigo-500 dark:text-indigo-400"
                  : "text-slate-400 dark:text-zinc-500"
            }`}
          >
            {icon}
          </div>
        )}
        <input
          id={inputId}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          className={`
            w-full bg-slate-50 dark:bg-zinc-700/80 border outline-none transition-all
            placeholder:text-slate-400 dark:placeholder:text-zinc-500
            text-slate-900 dark:text-white
            disabled:opacity-50 disabled:cursor-not-allowed
            ${icon ? "pl-10" : ""}
            ${sizeClasses[size]}
            ${
              error
                ? "border-rose-300 dark:border-rose-700 focus:ring-2 focus:ring-rose-100 dark:focus:ring-rose-900/30 focus:border-rose-500"
                : "border-slate-200 dark:border-zinc-600 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-900/30 focus:border-indigo-500 focus:bg-white dark:focus:bg-zinc-700"
            }
            ${className}
          `}
          {...props}
        />
      </div>
      {(hint || error) && (
        <p
          className={`text-xs mt-1.5 ${
            error
              ? "text-rose-500 dark:text-rose-400"
              : "text-slate-400 dark:text-zinc-500"
          }`}
        >
          {error || hint}
        </p>
      )}
    </div>
  );
};

/* ─────────────────────────────────────────────
   Custom Select
   ───────────────────────────────────────────── */

export interface SelectOption {
  value: string;
  label: string;
  icon?: string;
  description?: string;
  disabled?: boolean;
}

interface SelectProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  icon?: React.ReactNode;
  hint?: string;
  error?: string;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  required?: boolean;
}

export const Select: React.FC<SelectProps> = ({
  label,
  value,
  onChange,
  options,
  placeholder = "Seçim yapın...",
  icon,
  hint,
  error,
  disabled = false,
  size = "md",
  required = false,
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const [dropdownPos, setDropdownPos] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selectedOption = options.find((o) => o.value === value);

  const filteredOptions = options.filter((o) =>
    o.label.toLowerCase().includes(search.toLowerCase()),
  );

  const updatePos = () => {
    if (triggerRef.current) {
      const r = triggerRef.current.getBoundingClientRect();
      setDropdownPos({ top: r.bottom + 6, left: r.left, width: r.width });
    }
  };

  useEffect(() => {
    if (!open) return;
    updatePos();
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const dropdownEl = document.getElementById("select-portal-dropdown");
      if (
        ref.current &&
        !ref.current.contains(target) &&
        !(dropdownEl && dropdownEl.contains(target))
      ) {
        setOpen(false);
        setSearch("");
      }
    };
    const handleScroll = () => updatePos();
    const handleResize = () => updatePos();
    document.addEventListener("mousedown", handleClick);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleResize);
    };
  }, [open]);

  useEffect(() => {
    if (open && searchRef.current && options.length > 6) {
      searchRef.current.focus();
    }
  }, [open, options.length]);

  useEffect(() => {
    setHighlightIndex(-1);
  }, [search]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === "Enter" || e.key === " ") {
      if (!open) {
        e.preventDefault();
        setOpen(true);
      } else if (highlightIndex >= 0 && filteredOptions[highlightIndex]) {
        e.preventDefault();
        handleSelect(filteredOptions[highlightIndex].value);
      }
    }
    if (e.key === "Escape") {
      setOpen(false);
      setSearch("");
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setHighlightIndex((prev) =>
        prev < filteredOptions.length - 1 ? prev + 1 : 0,
      );
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((prev) =>
        prev > 0 ? prev - 1 : filteredOptions.length - 1,
      );
    }
  };

  // Scroll highlighted item into view
  useEffect(() => {
    if (highlightIndex >= 0 && listRef.current) {
      const item = listRef.current.children[highlightIndex] as HTMLElement;
      if (item) item.scrollIntoView({ block: "nearest" });
    }
  }, [highlightIndex]);

  const handleSelect = (val: string) => {
    onChange(val);
    setOpen(false);
    setSearch("");
  };

  const sizeClasses = {
    sm: "px-3 py-2 text-sm rounded-lg",
    md: "px-4 py-3 text-sm rounded-xl",
    lg: "px-4 py-3.5 text-base rounded-xl",
  };

  return (
    <div className="group" ref={ref}>
      {label && (
        <label
          className={`block text-sm font-bold mb-2 transition-colors ${
            error
              ? "text-rose-600 dark:text-rose-400"
              : open
                ? "text-indigo-600 dark:text-indigo-400"
                : "text-slate-700 dark:text-zinc-300"
          }`}
        >
          {label}
          {required && <span className="text-rose-500 ml-0.5">*</span>}
        </label>
      )}

      <div className="relative">
        {/* Trigger */}
        <button
          ref={triggerRef}
          type="button"
          onClick={() => {
            if (!disabled) setOpen(!open);
          }}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          className={`
            w-full flex items-center gap-2 bg-slate-50 dark:bg-zinc-700/80 border outline-none transition-all text-left
            disabled:opacity-50 disabled:cursor-not-allowed
            ${sizeClasses[size]}
            ${
              error
                ? "border-rose-300 dark:border-rose-700"
                : open
                  ? "border-indigo-500 ring-2 ring-indigo-100 dark:ring-indigo-900/30 bg-white dark:bg-zinc-700"
                  : "border-slate-200 dark:border-zinc-600 hover:border-slate-300 dark:hover:border-zinc-500"
            }
          `}
        >
          {icon && (
            <span
              className={`flex-shrink-0 transition-colors ${
                open
                  ? "text-indigo-500 dark:text-indigo-400"
                  : "text-slate-400 dark:text-zinc-500"
              }`}
            >
              {icon}
            </span>
          )}
          <span
            className={`flex-1 truncate ${
              selectedOption
                ? "text-slate-900 dark:text-white font-medium"
                : "text-slate-400 dark:text-zinc-500"
            }`}
          >
            {selectedOption ? (
              <span className="flex items-center gap-2">
                {selectedOption.icon && <span>{selectedOption.icon}</span>}
                {selectedOption.label}
              </span>
            ) : (
              placeholder
            )}
          </span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className={`h-4 w-4 flex-shrink-0 text-slate-400 dark:text-zinc-500 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </button>

        {/* Dropdown — rendered in a portal so it escapes any stacking context */}
        {open &&
          dropdownPos &&
          createPortal(
            <div
              id="select-portal-dropdown"
              style={{
                position: "fixed",
                top: dropdownPos.top,
                left: dropdownPos.left,
                width: dropdownPos.width,
                zIndex: 9999,
              }}
              className="bg-white dark:bg-zinc-800 rounded-xl shadow-2xl border border-slate-200 dark:border-zinc-600 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150"
            >
              {/* Search (only if many items) */}
              {options.length > 6 && (
                <div className="p-2 border-b border-slate-100 dark:border-zinc-700">
                  <div className="relative">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-zinc-500"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                      />
                    </svg>
                    <input
                      ref={searchRef}
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Ara..."
                      className="w-full pl-8 pr-3 py-2 text-sm bg-slate-50 dark:bg-zinc-700 border border-slate-200 dark:border-zinc-600 rounded-lg outline-none focus:ring-1 focus:ring-indigo-500 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500"
                    />
                  </div>
                </div>
              )}

              {/* Options list */}
              <div
                ref={listRef}
                className="max-h-52 overflow-y-auto py-1 scrollbar-thin"
              >
                {filteredOptions.length === 0 ? (
                  <div className="px-4 py-6 text-center text-sm text-slate-400 dark:text-zinc-500">
                    Sonuç bulunamadı
                  </div>
                ) : (
                  filteredOptions.map((option, idx) => {
                    const isSelected = option.value === value;
                    const isHighlighted = idx === highlightIndex;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() =>
                          !option.disabled && handleSelect(option.value)
                        }
                        disabled={option.disabled}
                        className={`
                        w-full px-4 py-2.5 text-left text-sm transition-colors flex items-center gap-3
                        disabled:opacity-40 disabled:cursor-not-allowed
                        ${
                          isSelected
                            ? "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 font-semibold"
                            : isHighlighted
                              ? "bg-slate-50 dark:bg-zinc-700 text-slate-900 dark:text-white"
                              : "text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-700/50"
                        }
                      `}
                      >
                        {option.icon && (
                          <span className="flex-shrink-0 text-base">
                            {option.icon}
                          </span>
                        )}
                        <div className="flex-1 min-w-0">
                          <span className="block truncate">{option.label}</span>
                          {option.description && (
                            <span className="block text-xs text-slate-400 dark:text-zinc-500 truncate mt-0.5">
                              {option.description}
                            </span>
                          )}
                        </div>
                        {isSelected && (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-4 w-4 flex-shrink-0 text-indigo-600 dark:text-indigo-400"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                              clipRule="evenodd"
                            />
                          </svg>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>,
            document.body,
          )}
      </div>

      {(hint || error) && (
        <p
          className={`text-xs mt-1.5 ${
            error
              ? "text-rose-500 dark:text-rose-400"
              : "text-slate-400 dark:text-zinc-500"
          }`}
        >
          {error || hint}
        </p>
      )}
    </div>
  );
};

/* ─────────────────────────────────────────────
   Quantity Stepper (for order form)
   ───────────────────────────────────────────── */

interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}

export const QuantityStepper: React.FC<QuantityStepperProps> = ({
  value,
  onChange,
  min = 1,
  max = 99,
  disabled = false,
}) => {
  return (
    <div
      className={`inline-flex items-center border border-slate-200 dark:border-zinc-600 rounded-xl overflow-hidden bg-slate-50 dark:bg-zinc-700/80 transition-all ${
        disabled ? "opacity-50 cursor-not-allowed" : ""
      }`}
    >
      <button
        type="button"
        onClick={() => value > min && onChange(value - 1)}
        disabled={disabled || value <= min}
        className="w-9 h-10 flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-600 hover:text-slate-700 dark:hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-4 w-4"
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path
            fillRule="evenodd"
            d="M3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z"
            clipRule="evenodd"
          />
        </svg>
      </button>
      <span className="w-10 h-10 flex items-center justify-center text-sm font-bold text-slate-800 dark:text-white border-x border-slate-200 dark:border-zinc-600 bg-white dark:bg-zinc-700 tabular-nums">
        {value}
      </span>
      <button
        type="button"
        onClick={() => value < max && onChange(value + 1)}
        disabled={disabled || value >= max}
        className="w-9 h-10 flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-600 hover:text-slate-700 dark:hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-4 w-4"
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path
            fillRule="evenodd"
            d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
            clipRule="evenodd"
          />
        </svg>
      </button>
    </div>
  );
};
