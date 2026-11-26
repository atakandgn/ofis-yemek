import { useEffect, useRef } from "react";

const ACTIVATION_KEYS = new Set([" ", "Spacebar", "Enter"]);

function isActivatable(target: EventTarget | null): target is HTMLElement {
  if (!(target instanceof HTMLElement)) return false;
  if (target.tagName === "BUTTON" || target.tagName === "A" || target.getAttribute("role") === "button") return true;
  if (target instanceof HTMLInputElement) {
    return ["button", "submit", "reset", "checkbox", "radio"].includes(target.type);
  }
  return false;
}

/**
 * Space/Enter ile oynanan oyunlar sırasında ve bittikten sonraki kısa bir süre boyunca,
 * odakta kalmış bir düğmenin bu tuşlarla yanlışlıkla tetiklenmesini engeller
 * (ör. maç biter bitmez vurmak için Space'e basınca sonuç penceresinin kapanması).
 * Olay yalnızca varsayılan davranışı engellenir; oyunun kendi tuş dinleyicileri çalışmaya devam eder.
 */
export function useActivationKeyGuard(active: boolean, graceMs = 3000) {
  const guardUntilRef = useRef(0);

  useEffect(() => {
    if (active) {
      guardUntilRef.current = Number.POSITIVE_INFINITY;
      return;
    }
    if (guardUntilRef.current === Number.POSITIVE_INFINITY) {
      guardUntilRef.current = Date.now() + graceMs;
      // Odaktaki düğmeyi bırak: süre dolduktan sonra da yanlışlıkla tetiklenmesin.
      const focused = document.activeElement;
      if (isActivatable(focused)) focused.blur();
    }
  }, [active, graceMs]);

  useEffect(() => {
    const guard = (event: KeyboardEvent) => {
      if (!ACTIVATION_KEYS.has(event.key)) return;
      if (Date.now() > guardUntilRef.current) return;
      if (event.key === "Enter" && event.target instanceof HTMLElement && event.target.closest("[data-key-guard-allow-enter]")) return;
      if (isActivatable(event.target)) event.preventDefault();
    };
    window.addEventListener("keydown", guard, true);
    window.addEventListener("keyup", guard, true);
    return () => {
      window.removeEventListener("keydown", guard, true);
      window.removeEventListener("keyup", guard, true);
    };
  }, []);
}
