import type { Exercise, FoodItem, Place } from './types'

/* Встроенная база: инвентарь, упражнения и продукты (КБЖУ на 100 г / 100 мл / 1 шт). Свои добавляются поверх. */

export const EQUIPMENT: { id: string; name: string; home?: boolean }[] = [
  { id: 'none', name: 'Свой вес', home: true },
  { id: 'mat', name: 'Коврик', home: true },
  { id: 'dumbbells', name: 'Гантели', home: true },
  { id: 'kettlebell', name: 'Гиря', home: true },
  { id: 'bands', name: 'Резинки / эспандер', home: true },
  { id: 'pullup_bar', name: 'Турник', home: true },
  { id: 'dip_bars', name: 'Брусья', home: true },
  { id: 'bench', name: 'Скамья', home: true },
  { id: 'jump_rope', name: 'Скакалка', home: true },
  { id: 'ab_wheel', name: 'Ролик для пресса', home: true },
  { id: 'box', name: 'Тумба / стул', home: true },
  { id: 'trx', name: 'Петли TRX', home: true },
  { id: 'barbell', name: 'Штанга' },
  { id: 'ez_bar', name: 'EZ-гриф' },
  { id: 'rack', name: 'Силовая рама' },
  { id: 'smith', name: 'Машина Смита' },
  { id: 'machine', name: 'Тренажёр' },
  { id: 'cable', name: 'Блок / кроссовер' },
  { id: 'leg_press', name: 'Жим ногами' },
  { id: 'treadmill', name: 'Беговая дорожка' },
  { id: 'bike', name: 'Велотренажёр' },
  { id: 'rower', name: 'Гребной тренажёр' },
]

export const MUSCLES = ['Грудь', 'Спина', 'Плечи', 'Бицепс', 'Трицепс', 'Предплечья', 'Квадрицепс', 'Бицепс бедра', 'Ягодицы', 'Икры', 'Пресс', 'Кор', 'Кардио', 'Всё тело']

type E = [string, string, string[], string[], Place[], Exercise['kind'], Exercise['unit']?, string?]
const RAW: E[] = [
  // грудь
  ['Жим штанги лёжа', 'Bench press', ['Грудь', 'Трицепс', 'Плечи'], ['barbell', 'bench'], ['gym'], 'strength', 'reps', 'Лопатки сведены, штанга к низу груди'],
  ['Жим гантелей лёжа', 'Dumbbell bench press', ['Грудь', 'Трицепс'], ['dumbbells', 'bench'], ['gym', 'home'], 'strength'],
  ['Жим на наклонной скамье', 'Incline bench press', ['Грудь', 'Плечи'], ['barbell', 'bench'], ['gym'], 'strength'],
  ['Жим гантелей на наклонной', 'Incline dumbbell press', ['Грудь', 'Плечи'], ['dumbbells', 'bench'], ['gym', 'home'], 'strength'],
  ['Разводка гантелей', 'Dumbbell fly', ['Грудь'], ['dumbbells', 'bench'], ['gym', 'home'], 'strength'],
  ['Сведение в кроссовере', 'Cable crossover', ['Грудь'], ['cable'], ['gym'], 'strength'],
  ['Жим в тренажёре на грудь', 'Machine chest press', ['Грудь', 'Трицепс'], ['machine'], ['gym'], 'strength'],
  ['Отжимания', 'Push-up', ['Грудь', 'Трицепс', 'Кор'], ['none'], ['home', 'gym', 'outside'], 'bodyweight', 'reps', 'Тело — прямая линия'],
  ['Отжимания с узкой постановкой', 'Diamond push-up', ['Трицепс', 'Грудь'], ['none'], ['home', 'gym', 'outside'], 'bodyweight'],
  ['Отжимания на брусьях', 'Dips', ['Грудь', 'Трицепс'], ['dip_bars'], ['gym', 'home', 'outside'], 'bodyweight'],
  ['Отжимания с ногами на опоре', 'Decline push-up', ['Грудь', 'Плечи'], ['box'], ['home', 'gym'], 'bodyweight'],
  // спина
  ['Подтягивания', 'Pull-up', ['Спина', 'Бицепс'], ['pullup_bar'], ['gym', 'home', 'outside'], 'bodyweight', 'reps', 'Полная амплитуда, без раскачки'],
  ['Подтягивания обратным хватом', 'Chin-up', ['Спина', 'Бицепс'], ['pullup_bar'], ['gym', 'home', 'outside'], 'bodyweight'],
  ['Австралийские подтягивания', 'Inverted row', ['Спина', 'Бицепс'], ['trx'], ['home', 'gym', 'outside'], 'bodyweight'],
  ['Становая тяга', 'Deadlift', ['Спина', 'Бицепс бедра', 'Ягодицы', 'Кор'], ['barbell'], ['gym'], 'strength', 'reps', 'Спина нейтральная, штанга вдоль ног'],
  ['Румынская тяга', 'Romanian deadlift', ['Бицепс бедра', 'Ягодицы', 'Спина'], ['barbell'], ['gym'], 'strength'],
  ['Румынская тяга с гантелями', 'Dumbbell RDL', ['Бицепс бедра', 'Ягодицы'], ['dumbbells'], ['gym', 'home'], 'strength'],
  ['Тяга штанги в наклоне', 'Barbell row', ['Спина', 'Бицепс'], ['barbell'], ['gym'], 'strength'],
  ['Тяга гантели одной рукой', 'One-arm dumbbell row', ['Спина', 'Бицепс'], ['dumbbells', 'bench'], ['gym', 'home'], 'strength'],
  ['Тяга верхнего блока', 'Lat pulldown', ['Спина', 'Бицепс'], ['cable'], ['gym'], 'strength'],
  ['Тяга горизонтального блока', 'Seated cable row', ['Спина'], ['cable'], ['gym'], 'strength'],
  ['Тяга резинки к поясу', 'Band row', ['Спина'], ['bands'], ['home', 'outside'], 'strength'],
  ['Гиперэкстензия', 'Back extension', ['Спина', 'Ягодицы'], ['machine'], ['gym'], 'strength'],
  ['Супермен', 'Superman', ['Спина', 'Ягодицы'], ['mat'], ['home'], 'bodyweight', 'time'],
  ['Махи гирей', 'Kettlebell swing', ['Ягодицы', 'Бицепс бедра', 'Кор', 'Кардио'], ['kettlebell'], ['home', 'gym'], 'strength'],
  // плечи
  ['Жим штанги стоя', 'Overhead press', ['Плечи', 'Трицепс', 'Кор'], ['barbell'], ['gym'], 'strength'],
  ['Жим гантелей сидя', 'Seated dumbbell press', ['Плечи', 'Трицепс'], ['dumbbells', 'bench'], ['gym', 'home'], 'strength'],
  ['Махи гантелями в стороны', 'Lateral raise', ['Плечи'], ['dumbbells'], ['gym', 'home'], 'strength'],
  ['Махи в наклоне', 'Rear delt fly', ['Плечи', 'Спина'], ['dumbbells'], ['gym', 'home'], 'strength'],
  ['Тяга к подбородку', 'Upright row', ['Плечи'], ['barbell'], ['gym'], 'strength'],
  ['Face pull', 'Face pull', ['Плечи', 'Спина'], ['cable'], ['gym'], 'strength'],
  ['Отжимания уголком', 'Pike push-up', ['Плечи', 'Трицепс'], ['none'], ['home', 'outside'], 'bodyweight'],
  ['Отжимания в стойке на руках', 'Handstand push-up', ['Плечи', 'Трицепс'], ['none'], ['home', 'gym'], 'bodyweight'],
  ['Жим резинки над головой', 'Band overhead press', ['Плечи'], ['bands'], ['home'], 'strength'],
  // руки
  ['Подъём штанги на бицепс', 'Barbell curl', ['Бицепс'], ['barbell'], ['gym'], 'strength'],
  ['Подъём гантелей на бицепс', 'Dumbbell curl', ['Бицепс'], ['dumbbells'], ['gym', 'home'], 'strength'],
  ['Молотки', 'Hammer curl', ['Бицепс', 'Предплечья'], ['dumbbells'], ['gym', 'home'], 'strength'],
  ['Подъём EZ-грифа', 'EZ-bar curl', ['Бицепс'], ['ez_bar'], ['gym'], 'strength'],
  ['Сгибания на блоке', 'Cable curl', ['Бицепс'], ['cable'], ['gym'], 'strength'],
  ['Сгибания с резинкой', 'Band curl', ['Бицепс'], ['bands'], ['home'], 'strength'],
  ['Французский жим', 'Skull crusher', ['Трицепс'], ['ez_bar', 'bench'], ['gym'], 'strength'],
  ['Разгибания на блоке', 'Triceps pushdown', ['Трицепс'], ['cable'], ['gym'], 'strength'],
  ['Разгибание гантели из-за головы', 'Overhead triceps extension', ['Трицепс'], ['dumbbells'], ['gym', 'home'], 'strength'],
  ['Обратные отжимания от скамьи', 'Bench dips', ['Трицепс'], ['bench'], ['home', 'gym'], 'bodyweight'],
  ['Жим узким хватом', 'Close-grip bench press', ['Трицепс', 'Грудь'], ['barbell', 'bench'], ['gym'], 'strength'],
  ['Сгибания запястий', 'Wrist curl', ['Предплечья'], ['dumbbells'], ['gym', 'home'], 'strength'],
  ['Вис на турнике', 'Dead hang', ['Предплечья', 'Спина'], ['pullup_bar'], ['gym', 'home', 'outside'], 'bodyweight', 'time'],
  // ноги
  ['Приседания со штангой', 'Back squat', ['Квадрицепс', 'Ягодицы', 'Кор'], ['barbell', 'rack'], ['gym'], 'strength', 'reps', 'Колени по линии носков, глубина до параллели'],
  ['Фронтальные приседания', 'Front squat', ['Квадрицепс', 'Кор'], ['barbell', 'rack'], ['gym'], 'strength'],
  ['Гоблет-приседания', 'Goblet squat', ['Квадрицепс', 'Ягодицы'], ['dumbbells'], ['gym', 'home'], 'strength'],
  ['Приседания', 'Bodyweight squat', ['Квадрицепс', 'Ягодицы'], ['none'], ['home', 'outside', 'gym'], 'bodyweight'],
  ['Приседания с прыжком', 'Jump squat', ['Квадрицепс', 'Ягодицы', 'Кардио'], ['none'], ['home', 'outside'], 'bodyweight'],
  ['Болгарские выпады', 'Bulgarian split squat', ['Квадрицепс', 'Ягодицы'], ['bench'], ['gym', 'home'], 'strength'],
  ['Выпады', 'Lunges', ['Квадрицепс', 'Ягодицы'], ['none'], ['home', 'gym', 'outside'], 'bodyweight'],
  ['Выпады с гантелями', 'Dumbbell lunges', ['Квадрицепс', 'Ягодицы'], ['dumbbells'], ['gym', 'home'], 'strength'],
  ['Жим ногами', 'Leg press', ['Квадрицепс', 'Ягодицы'], ['leg_press'], ['gym'], 'strength'],
  ['Разгибания ног в тренажёре', 'Leg extension', ['Квадрицепс'], ['machine'], ['gym'], 'strength'],
  ['Сгибания ног в тренажёре', 'Leg curl', ['Бицепс бедра'], ['machine'], ['gym'], 'strength'],
  ['Ягодичный мост', 'Glute bridge', ['Ягодицы', 'Бицепс бедра'], ['mat'], ['home', 'gym'], 'bodyweight'],
  ['Хип-траст со штангой', 'Hip thrust', ['Ягодицы'], ['barbell', 'bench'], ['gym'], 'strength'],
  ['Зашагивания на тумбу', 'Step-up', ['Квадрицепс', 'Ягодицы'], ['box'], ['home', 'gym'], 'bodyweight'],
  ['Подъёмы на носки', 'Calf raise', ['Икры'], ['none'], ['home', 'gym', 'outside'], 'bodyweight'],
  ['Подъёмы на носки в тренажёре', 'Machine calf raise', ['Икры'], ['machine'], ['gym'], 'strength'],
  ['Пистолетик', 'Pistol squat', ['Квадрицепс', 'Ягодицы', 'Кор'], ['none'], ['home', 'outside', 'gym'], 'bodyweight'],
  ['Стульчик у стены', 'Wall sit', ['Квадрицепс'], ['none'], ['home'], 'bodyweight', 'time'],
  // пресс и кор
  ['Планка', 'Plank', ['Кор', 'Пресс'], ['mat'], ['home', 'gym', 'outside'], 'bodyweight', 'time', 'Таз не проваливается'],
  ['Боковая планка', 'Side plank', ['Кор'], ['mat'], ['home', 'gym'], 'bodyweight', 'time'],
  ['Скручивания', 'Crunch', ['Пресс'], ['mat'], ['home', 'gym'], 'bodyweight'],
  ['Подъём ног в висе', 'Hanging leg raise', ['Пресс', 'Кор'], ['pullup_bar'], ['gym', 'home', 'outside'], 'bodyweight'],
  ['Подъём ног лёжа', 'Lying leg raise', ['Пресс'], ['mat'], ['home', 'gym'], 'bodyweight'],
  ['Велосипед', 'Bicycle crunch', ['Пресс'], ['mat'], ['home', 'gym'], 'bodyweight'],
  ['Русские скручивания', 'Russian twist', ['Пресс', 'Кор'], ['mat'], ['home', 'gym'], 'bodyweight'],
  ['Ролик для пресса', 'Ab wheel rollout', ['Пресс', 'Кор'], ['ab_wheel'], ['home', 'gym'], 'bodyweight'],
  ['Скалолаз', 'Mountain climber', ['Кор', 'Кардио'], ['none'], ['home', 'gym', 'outside'], 'bodyweight', 'time'],
  ['Мёртвый жук', 'Dead bug', ['Кор'], ['mat'], ['home', 'gym'], 'bodyweight'],
  ['Уголок', 'L-sit', ['Пресс', 'Кор'], ['dip_bars'], ['home', 'gym', 'outside'], 'bodyweight', 'time'],
  // кардио и всё тело
  ['Бег', 'Running', ['Кардио'], ['none'], ['outside'], 'cardio', 'distance'],
  ['Бег на дорожке', 'Treadmill run', ['Кардио'], ['treadmill'], ['gym'], 'cardio', 'distance'],
  ['Ходьба', 'Walking', ['Кардио'], ['none'], ['outside'], 'cardio', 'distance'],
  ['Велотренажёр', 'Stationary bike', ['Кардио'], ['bike'], ['gym', 'home'], 'cardio', 'time'],
  ['Велосипед на улице', 'Cycling', ['Кардио'], ['none'], ['outside'], 'cardio', 'distance'],
  ['Гребля', 'Rowing', ['Кардио', 'Спина'], ['rower'], ['gym'], 'cardio', 'time'],
  ['Скакалка', 'Jump rope', ['Кардио', 'Икры'], ['jump_rope'], ['home', 'outside', 'gym'], 'cardio', 'time'],
  ['Бёрпи', 'Burpee', ['Всё тело', 'Кардио'], ['none'], ['home', 'gym', 'outside'], 'bodyweight'],
  ['Прыжки «звёздочка»', 'Jumping jacks', ['Кардио'], ['none'], ['home', 'outside'], 'cardio', 'time'],
  ['Трастеры с гантелями', 'Dumbbell thruster', ['Всё тело'], ['dumbbells'], ['home', 'gym'], 'strength'],
  ['Турецкий подъём', 'Turkish get-up', ['Всё тело', 'Кор'], ['kettlebell'], ['home', 'gym'], 'strength'],
  ['Прыжки на тумбу', 'Box jump', ['Квадрицепс', 'Кардио'], ['box'], ['gym', 'home'], 'bodyweight'],
  // растяжка
  ['Растяжка задней поверхности бедра', 'Hamstring stretch', ['Бицепс бедра'], ['mat'], ['home', 'gym'], 'stretch', 'time'],
  ['Растяжка грудных у стены', 'Chest stretch', ['Грудь'], ['none'], ['home', 'gym'], 'stretch', 'time'],
  ['Поза ребёнка', "Child's pose", ['Спина'], ['mat'], ['home'], 'stretch', 'time'],
  ['Кошка-корова', 'Cat-cow', ['Спина', 'Кор'], ['mat'], ['home'], 'stretch', 'time'],
  ['Растяжка сгибателей бедра', 'Hip flexor stretch', ['Квадрицепс'], ['mat'], ['home', 'gym'], 'stretch', 'time'],
  ['Йога / мобилити', 'Yoga flow', ['Всё тело'], ['mat'], ['home'], 'stretch', 'time'],
]

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const BASE_EXERCISES: Exercise[] = RAW.map(([name, en, muscles, equipment, places, kind, unit, tips]) => ({
  id: 'x-' + slug(en), name, en, muscles, equipment, places, kind, unit: unit || (kind === 'cardio' || kind === 'stretch' ? 'time' : 'reps'), tips,
}))

export const WORKOUT_TYPES = ['Силовая', 'Фулбади', 'Верх', 'Низ', 'Тяни', 'Толкай', 'Ноги', 'Кардио', 'HIIT', 'Растяжка', 'Мобилити', 'Бег', 'Спорт / игра', 'Прогулка']

type F = [string, number, number, number, number, FoodItem['per']?, number?]
const FOODS_RAW: F[] = [
  ['Куриная грудка (варёная)', 137, 29.8, 1.8, 0.5], ['Куриное бедро', 185, 18, 12, 0], ['Говядина (варёная)', 254, 25.8, 16.8, 0],
  ['Свинина постная', 242, 27, 14, 0], ['Индейка (филе)', 114, 24, 1.5, 0], ['Фарш говяжий', 254, 17, 20, 0],
  ['Лосось', 208, 20, 13, 0], ['Тунец консервированный', 116, 26, 1, 0], ['Минтай', 72, 16, 1, 0], ['Креветки', 95, 20, 1.5, 0],
  ['Яйцо куриное', 78, 6.3, 5.3, 0.6, 'pcs', 55], ['Яичный белок', 52, 11, 0.2, 0.7],
  ['Творог 5%', 121, 17, 5, 1.8], ['Творог 0%', 71, 16.5, 0, 1.3], ['Молоко 2.5%', 52, 2.8, 2.5, 4.7, 'ml'], ['Кефир 1%', 40, 3, 1, 4, 'ml'],
  ['Йогурт греческий', 66, 10, 0.4, 4], ['Сыр твёрдый', 356, 25, 28, 0], ['Протеин (порция 30 г)', 120, 24, 1.5, 3, 'pcs', 30],
  ['Гречка (варёная)', 110, 4.2, 1.1, 21.3], ['Рис (варёный)', 130, 2.7, 0.3, 28], ['Овсянка (сухая)', 352, 12.3, 6.1, 59.5], ['Овсянка на воде', 88, 3, 1.7, 15],
  ['Макароны (варёные)', 158, 5.8, 0.9, 31], ['Картофель варёный', 82, 2, 0.4, 16.7], ['Картофель фри', 312, 3.4, 15, 41], ['Хлеб белый', 265, 8, 3.2, 49],
  ['Хлеб цельнозерновой', 247, 13, 3.4, 41], ['Лаваш', 277, 9, 1, 57], ['Булгур (варёный)', 83, 3, 0.2, 18.6],
  ['Банан', 89, 1.1, 0.3, 22.8, 'pcs', 120], ['Яблоко', 52, 0.3, 0.2, 13.8, 'pcs', 180], ['Апельсин', 47, 0.9, 0.1, 11.8, 'pcs', 150], ['Ягоды', 50, 0.8, 0.4, 11],
  ['Огурец', 15, 0.7, 0.1, 3.6], ['Помидор', 18, 0.9, 0.2, 3.9], ['Брокколи', 34, 2.8, 0.4, 6.6], ['Салат овощной', 30, 1.3, 0.2, 5],
  ['Авокадо', 160, 2, 14.7, 8.5], ['Орехи грецкие', 654, 15, 65, 14], ['Арахисовая паста', 588, 25, 50, 20], ['Миндаль', 579, 21, 50, 22],
  ['Масло оливковое', 884, 0, 100, 0], ['Масло сливочное', 717, 0.9, 81, 0.1], ['Мёд', 304, 0.3, 0, 82], ['Сахар', 398, 0, 0, 99.8],
  ['Шоколад тёмный', 546, 4.9, 31, 61], ['Печенье', 480, 6, 22, 65], ['Чипсы', 536, 7, 35, 53], ['Пицца', 266, 11, 10, 33],
  ['Бургер', 295, 17, 14, 24, 'pcs', 220], ['Донер / шаурма', 215, 12, 10, 20, 'pcs', 350], ['Плов', 190, 6, 8, 24], ['Борщ', 49, 1.1, 2.2, 6.7],
  ['Пельмени', 275, 12, 13, 29], ['Манты', 220, 10, 10, 22, 'pcs', 60], ['Бешбармак', 210, 13, 10, 17], ['Баурсак', 380, 7, 20, 44, 'pcs', 25],
  ['Кофе без сахара', 2, 0.1, 0, 0, 'ml'], ['Чай без сахара', 1, 0, 0, 0.2, 'ml'], ['Кола', 42, 0, 0, 10.6, 'ml'], ['Энергетик', 45, 0, 0, 11, 'ml'], ['Сок апельсиновый', 45, 0.7, 0.2, 10.4, 'ml'],
]
export const BASE_FOODS: FoodItem[] = FOODS_RAW.map(([name, kcal, p, f, c, per, pcs], i) => ({ id: 'f-' + i, name, kcal, p, f, c, per: per || 'g', pcsGrams: pcs, source: 'base' }))

/** Поиск продукта в открытой базе Open Food Facts (нужен интернет; найденное сохраняется в «Мои продукты») */
export async function searchOpenFood(q: string): Promise<FoodItem[]> {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&json=1&page_size=20&fields=code,product_name,brands,nutriments`
  const { httpFetch } = await import('./ai')
  const r = await httpFetch(url, { method: 'GET' })
  const j = await r.json()
  return (j.products || []).filter((p: any) => p.product_name && p.nutriments?.['energy-kcal_100g'] != null).map((p: any) => ({
    id: 'off-' + p.code, name: p.product_name, brand: p.brands, source: 'off', per: 'g',
    kcal: Math.round(p.nutriments['energy-kcal_100g']), p: +(p.nutriments.proteins_100g || 0).toFixed(1), f: +(p.nutriments.fat_100g || 0).toFixed(1), c: +(p.nutriments.carbohydrates_100g || 0).toFixed(1),
  }))
}

/** Оценка максимума на 1 повтор (Эпли) — чтобы честно сравнивать «5×80» и «8×70» */
export const e1rm = (w: number, r: number) => (r <= 1 ? w : Math.round(w * (1 + r / 30) * 10) / 10)

/** Суточная норма по Миффлину — Сан Жеору (ориентир, не медицинский совет) */
export function dailyKcal(sex: 'm' | 'f' | undefined, kg?: number, cm?: number, age?: number, level: 'low' | 'mid' | 'high' = 'mid', goal?: string) {
  if (!kg || !cm || !age) return undefined
  const bmr = 10 * kg + 6.25 * cm - 5 * age + (sex === 'f' ? -161 : 5)
  const tdee = bmr * (level === 'low' ? 1.375 : level === 'high' ? 1.725 : 1.55)
  return Math.round(goal === 'lose' ? tdee - 400 : goal === 'gain' ? tdee + 300 : tdee)
}
