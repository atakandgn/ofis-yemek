export const PERSON_NAME_MAX_LENGTH = 50;

const PERSON_NAME_PATTERN = /^\p{L}+(?: \p{L}+)*$/u;

export function normalizePersonName(value: string): string {
  return value.normalize("NFC").trim().replace(/ +/g, " ");
}

export function validatePersonName(
  value: unknown,
  label: "Ad" | "Soyad",
): { valid: true; value: string } | { valid: false; error: string } {
  if (typeof value !== "string") {
    return { valid: false, error: `${label} zorunludur` };
  }
  const normalized = normalizePersonName(value);
  if (!normalized) {
    return { valid: false, error: `${label} zorunludur` };
  }
  if ([...normalized].length > PERSON_NAME_MAX_LENGTH) {
    return {
      valid: false,
      error: `${label} en fazla ${PERSON_NAME_MAX_LENGTH} karakter olabilir`,
    };
  }
  if (!PERSON_NAME_PATTERN.test(normalized)) {
    return {
      valid: false,
      error: `${label} yalnızca harf ve kelimeler arasında boşluk içerebilir`,
    };
  }
  return { valid: true, value: normalized };
}

export function hasCompleteIdentity(input: {
  name?: string | null;
  surname?: string | null;
}): boolean {
  return (
    validatePersonName(input.name, "Ad").valid &&
    validatePersonName(input.surname, "Soyad").valid
  );
}
