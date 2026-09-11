import type { BossBoostId } from "../../types";
import { DETECTIVE_RECIPES } from "./detectiveRecipeClues";

export interface DetectiveFood {
  id: string;
  name: string;
  emoji: string;
}

export interface DetectiveClue extends DetectiveFood {
  clue: string;
  answerId?: string;
  kind?: "ingredients" | "recipe";
}

export interface DetectiveQuestion {
  id: string;
  clue: string;
  answerId: string;
  options: DetectiveFood[];
  kind: "clue" | "ingredients" | "recipe";
}

export const DETECTIVE_QUESTION_COUNT = 10;

export const DETECTIVE_CLUES: readonly DetectiveClue[] = [
  { id: "doner", name: "Döner", emoji: "🥙", clue: "Dikey şişte dönerek pişer, ince ince kesilerek servis edilir." },
  { id: "pizza", name: "Pizza", emoji: "🍕", clue: "Yuvarlak hamuru peynir ve sosla pişer, çoğunlukla üçgen dilimlenir." },
  { id: "burger", name: "Burger", emoji: "🍔", clue: "İki yuvarlak ekmek arasında köfte, yeşillik ve sos bulunur." },
  { id: "ayran", name: "Ayran", emoji: "🥛", clue: "Yoğurt, su ve tuzun köpüklü birlikteliğidir." },
  { id: "baklava", name: "Baklava", emoji: "🧈", clue: "İncecik yufka katları, fıstık ve şerbetle hazırlanan tatlıdır." },
  { id: "manti", name: "Mantı", emoji: "🥟", clue: "Minik hamur bohçaları yoğurt ve tereyağlı sosla buluşur." },
  { id: "pide", name: "Pide", emoji: "🫓", clue: "Uzun, kayık biçimli hamurun üzerinde kıyma veya peynir taşır." },
  { id: "lahmacun", name: "Lahmacun", emoji: "🌮", clue: "İnce ve yuvarlak hamurun üstünde baharatlı kıymalı harç vardır." },
  { id: "kebap", name: "Kebap", emoji: "🍢", clue: "Baharatlı et şişe dizilir ve ateş üzerinde pişirilir." },
  { id: "sushi", name: "Sushi", emoji: "🍣", clue: "Sirkeli pirinç, yosun ve deniz ürünleriyle hazırlanan Japon lezzetidir." },
  { id: "makarna", name: "Makarna", emoji: "🍝", clue: "Haşlanan hamur çeşitleri domatesli veya kremalı sosla servis edilir." },
  { id: "salata", name: "Salata", emoji: "🥗", clue: "Taze yeşillik ve sebzelerin hafif, renkli karışımıdır." },
  { id: "corba", name: "Mercimek Çorbası", emoji: "🥣", clue: "Turuncu bakliyatla yapılan, sıcak ve pürüzsüz başlangıç yemeğidir." },
  { id: "waffle", name: "Waffle", emoji: "🧇", clue: "Kare izli hamuru çikolata ve meyvelerle süslenen tatlıdır." },
  { id: "kumpir", name: "Kumpir", emoji: "🥔", clue: "Fırınlanmış büyük patates tereyağı, kaşar ve çeşitli mezelerle doldurulur." },
  { id: "tavuk", name: "Izgara Tavuk", emoji: "🍗", clue: "Marine edilmiş beyaz et ızgarada kızartılarak hazırlanır." },
  { id: "iskender", name: "İskender", emoji: "🥙", clue: "Döner dilimleri pide üzerinde domates sosu, yoğurt ve kızgın tereyağıyla servis edilir." },
  { id: "adana", name: "Adana Kebap", emoji: "🌶️", clue: "Acılı kıyma geniş bir şişe sıvanır ve köz ateşinde pişirilir." },
  { id: "kofte", name: "Köfte", emoji: "🧆", clue: "Kıyma; soğan, baharat ve ekmek içiyle yoğrulup küçük parçalar hâlinde pişirilir." },
  { id: "kuru_fasulye", name: "Kuru Fasulye", emoji: "🫘", clue: "Beyaz bakliyat, salçalı suda ağır ağır pişer ve çoğunlukla pilavla yenir." },
  { id: "pilav", name: "Pirinç Pilavı", emoji: "🍚", clue: "Taneleri tereyağında kavrulan pirinç, suyunu çekene kadar pişirilir." },
  { id: "menemen", name: "Menemen", emoji: "🍳", clue: "Yumurta; domates ve biberle tavada buluşan kahvaltılık yemektir." },
  { id: "gozleme", name: "Gözleme", emoji: "🫓", clue: "İnce açılmış hamur peynirli, patatesli veya ıspanaklı içle sacda pişer." },
  { id: "borek", name: "Börek", emoji: "🥐", clue: "Yufka katları peynirli, kıymalı ya da patatesli harçla fırınlanır." },
  { id: "sarma", name: "Yaprak Sarma", emoji: "🍃", clue: "Asma yaprağı pirinçli iç harcın çevresine ince rulolar hâlinde sarılır." },
  { id: "dolma", name: "Biber Dolması", emoji: "🫑", clue: "Oyulmuş sebzenin içi pirinçli veya kıymalı harçla doldurulup pişirilir." },
  { id: "simit", name: "Simit", emoji: "🥨", clue: "Halka biçimindeki hamur pekmeze batırılıp bol susamla fırınlanır." },
  { id: "tost", name: "Kaşarlı Tost", emoji: "🥪", clue: "İki ekmek dilimi arasındaki peynir sıcak metal plakalar arasında eritilir." },
  { id: "balik_ekmek", name: "Balık Ekmek", emoji: "🐟", clue: "Izgara balık; soğan ve yeşillikle yarım ekmeğin içine yerleştirilir." },
  { id: "hamsi_tava", name: "Hamsi Tava", emoji: "🐟", clue: "Küçük Karadeniz balıkları mısır ununa bulanıp tavada halka şeklinde kızartılır." },
  { id: "kunefe", name: "Künefe", emoji: "🧀", clue: "Tel kadayıfın arasındaki tuzsuz peynir pişince uzar, üzerine şerbet dökülür." },
  { id: "sutlac", name: "Sütlaç", emoji: "🍮", clue: "Süt, pirinç ve şekerle hazırlanan hafif tatlı bazen fırında kızartılır." },
  { id: "lokum", name: "Lokum", emoji: "🍬", clue: "Nişasta ve şekerle yapılan yumuşak küpler pudra şekeriyle kaplanır." },
  { id: "dondurma", name: "Dondurma", emoji: "🍨", clue: "Sütlü karışım dondurularak külah veya kâsede soğuk servis edilir." },
  { id: "taco", name: "Taco", emoji: "🌮", clue: "Katlanmış mısır tortillası et, sebze ve salsa ile doldurulan Meksika yemeğidir." },
  { id: "ramen", name: "Ramen", emoji: "🍜", clue: "Erişte; yoğun et suyunda yumurta, sebze ve et dilimleriyle sunulur." },
  { id: "falafel", name: "Falafel", emoji: "🧆", clue: "Nohut ve baharat karışımından yapılan küçük toplar kızartılarak hazırlanır." },
  { id: "humus", name: "Humus", emoji: "🫘", clue: "Nohut, tahin, limon ve zeytinyağının pürüzsüz mezesidir." },
  { id: "kruvasan", name: "Kruvasan", emoji: "🥐", clue: "Kat kat tereyağlı hamur hilal biçiminde kabarıp çıtırlaşır." },
  { id: "cheesecake", name: "Cheesecake", emoji: "🍰", clue: "Bisküvi tabanı üzerinde yoğun krem peynir dolgusu bulunan tatlıdır." },
  { id: "donut", name: "Donut", emoji: "🍩", clue: "Ortası delik kızarmış hamur şekerli kaplama veya çikolatayla süslenir." },
  { id: "paella", name: "Paella", emoji: "🥘", clue: "Safranlı pirinç deniz ürünleri veya etle geniş tavada pişirilen İspanyol yemeğidir." },
  { id: "risotto", name: "Risotto", emoji: "🍚", clue: "Pirinç, sıcak suyu azar azar çekerek kremamsı kıvama gelen İtalyan yemeğidir." },
  { id: "lazanya", name: "Lazanya", emoji: "🍝", clue: "Geniş makarna yaprakları kıymalı sos, beşamel ve peynirle kat kat fırınlanır." },
  { id: "pad_thai", name: "Pad Thai", emoji: "🍜", clue: "Pirinç eriştesi; yumurta, yer fıstığı ve ekşi-tatlı sosla wok tavada çevrilir." },
  { id: "nachos", name: "Nachos", emoji: "🧀", clue: "Üçgen mısır cipsleri erimiş peynir, salsa ve jalapeño ile paylaşılır." },
  { id: "burrito", name: "Burrito", emoji: "🌯", clue: "Büyük tortilla; pirinç, fasulye, et ve sebzelerin çevresine dürüm gibi sarılır." },
  { id: "hotdog", name: "Hot Dog", emoji: "🌭", clue: "Uzun sandviç ekmeğinin içine sosis konur, hardal ve ketçapla tamamlanır." },
  { id: "pancake", name: "Pancake", emoji: "🥞", clue: "Tavada pişen küçük yuvarlak hamurlar üst üste dizilip şurupla servis edilir." },
  { id: "tiramisu", name: "Tiramisu", emoji: "🍰", clue: "Kahveyle ıslatılmış kedi dili, mascarpone kreması ve kakaoyla katmanlanır." },
  ...DETECTIVE_RECIPES.flatMap(([id, name, emoji, ingredients, recipe]): DetectiveClue[] => [
    { id: `${id}:ingredients`, answerId: id, name, emoji, kind: "ingredients", clue: `${ingredients} = ?` },
    { id: `${id}:recipe`, answerId: id, name, emoji, kind: "recipe", clue: recipe },
  ]),
];

export const DETECTIVE_POOL_SIZE = DETECTIVE_CLUES.length;

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
  }
  return shuffled;
}

export function buildDetectiveQuestions(
  random: () => number = Math.random,
  seenQuestionIds: readonly string[] = [],
): DetectiveQuestion[] {
  const seen = new Map(seenQuestionIds.map((id, index) => [id, index]));
  // Görülmemiş sorular önce; havuz bitince en uzun süredir görülmeyenler.
  const candidates = shuffle(DETECTIVE_CLUES, random).sort(
    (a, b) => (seen.get(a.id) ?? -1) - (seen.get(b.id) ?? -1),
  );
  const foods = Array.from(new Map(DETECTIVE_CLUES.map((entry) => {
    const id = entry.answerId ?? entry.id;
    return [id, { id, name: entry.name, emoji: entry.emoji }] as const;
  })).values());
  const selected: DetectiveClue[] = [];
  const usedAnswers = new Set<string>();
  const kinds = shuffle(["clue", "ingredients", "recipe"] as const, random);
  for (let index = 0; index < DETECTIVE_QUESTION_COUNT; index += 1) {
    const available = candidates.filter((entry) => !usedAnswers.has(entry.answerId ?? entry.id));
    const unseen = available.filter((entry) => !seen.has(entry.id));
    const pool = unseen.length ? unseen : available;
    const next = pool.find((entry) => (entry.kind ?? "clue") === kinds[index % kinds.length]) ?? pool[0];
    if (!next) break;
    selected.push(next);
    usedAnswers.add(next.answerId ?? next.id);
  }
  return selected
    .map((answer) => {
      const answerId = answer.answerId ?? answer.id;
      const distractors = shuffle(
        foods.filter((candidate) => candidate.id !== answerId),
        random,
      ).slice(0, 2);
      return {
        id: answer.id,
        clue: answer.clue,
        answerId,
        kind: answer.kind ?? "clue",
        options: shuffle(
          [{ ...answer, id: answerId }, ...distractors].map(({ id, name, emoji }) => ({
            id,
            name,
            emoji,
          })),
          random,
        ),
      };
    });
}

export function getDetectiveConfig(boostId: BossBoostId) {
  return {
    durationMs: boostId === "ayran" ? 28_000 : 25_000,
    questionDurationMs: boostId === "focus" ? 3_000 : 2_500,
    correctPoints: boostId === "focus" ? 12 : 10,
    maxScore: boostId === "focus" ? 120 : 100,
  };
}

export function scoreDetectiveAnswer(input: {
  score: number;
  correct: boolean;
  boostId: BossBoostId;
  shieldAvailable: boolean;
}) {
  const config = getDetectiveConfig(input.boostId);
  if (input.correct) {
    return {
      score: Math.min(config.maxScore, input.score + config.correctPoints),
      shieldAvailable: input.shieldAvailable,
      blocked: false,
      points: config.correctPoints,
    };
  }
  if (input.boostId === "doner" && input.shieldAvailable) {
    return {
      score: input.score,
      shieldAvailable: false,
      blocked: true,
      points: 0,
    };
  }
  return {
    score: Math.max(0, input.score - 5),
    shieldAvailable: input.shieldAvailable,
    blocked: false,
    points: -5,
  };
}
