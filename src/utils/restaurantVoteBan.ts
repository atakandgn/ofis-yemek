export const ANTEPLIOGLU_BAN_REASON =
  "BANLI: AntepliOğlu affedilmedi. Unutulmadı.⚰️ Sipariş verilmeyecek. Mr. SummerBuy için adalet! ⚖️";

export function normalizeRestaurantVoteName(name: string): string {
  return name
    .toLocaleLowerCase("tr-TR")
    .normalize("NFKC")
    .replace(/[ıİ]/g, (char) => (char === "İ" ? "i" : "i"))
    .replace(/[ğĞ]/g, "g")
    .replace(/[üÜ]/g, "u")
    .replace(/[şŞ]/g, "s")
    .replace(/[öÖ]/g, "o")
    .replace(/[çÇ]/g, "c")
    .replace(/[^a-z0-9]/g, "");
}

export function isAntepliogluName(name: string): boolean {
  return normalizeRestaurantVoteName(name) === "anteplioglu";
}
