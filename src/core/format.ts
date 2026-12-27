import { t } from './i18n';
import type { ArrowStyle, Lang, Maneuver } from './types';

export function formatDistance(m: number, lang: Lang): string {
  if (m < 1000) {
    const step = m < 100 ? 10 : 50;
    const rounded = Math.max(10, Math.round(m / step) * step);
    if (rounded < 1000) return `${rounded} m`;
  }
  const km = m / 1000;
  const text = km < 10 ? km.toFixed(1) : String(Math.round(km));
  return `${lang === 'vi' ? text.replace('.', ',') : text} km`;
}

export function formatDuration(seconds: number, lang: Lang): string {
  const min = Math.max(1, Math.round(seconds / 60));
  if (min < 60) return `${min} ${t(lang, 'minutes')}`;
  const rest = min % 60;
  const h = `${Math.floor(min / 60)} ${t(lang, 'hours')}`;
  return rest ? `${h} ${rest} ${t(lang, 'minutes')}` : h;
}

type Turn =
  | 'straight' | 'slightRight' | 'right' | 'sharpRight' | 'uturn' | 'sharpLeft' | 'left'
  | 'slightLeft' | 'keepRight' | 'keepLeft' | 'exitRight' | 'exitLeft' | 'merge'
  | 'roundabout' | 'ferry' | 'arrive' | 'arriveRight' | 'arriveLeft';

const TYPES: Record<number, Turn> = {
  4: 'arrive', 5: 'arriveRight', 6: 'arriveLeft', 9: 'slightRight', 10: 'right', 11: 'sharpRight',
  12: 'uturn', 13: 'uturn', 14: 'sharpLeft', 15: 'left', 16: 'slightLeft', 18: 'keepRight',
  19: 'keepLeft', 20: 'exitRight', 21: 'exitLeft', 23: 'keepRight', 24: 'keepLeft', 25: 'merge',
  26: 'roundabout', 28: 'ferry', 37: 'merge', 38: 'merge',
};

export const turnOf = (type: number): Turn => TYPES[type] ?? 'straight';

const PHRASE: Record<Turn, [vi: string, en: string]> = {
  straight: ['Đi thẳng', 'Continue straight'],
  slightRight: ['Chếch phải', 'Bear right'],
  right: ['Rẽ phải', 'Turn right'],
  sharpRight: ['Ngoặt phải', 'Sharp right'],
  uturn: ['Quay đầu', 'Make a U-turn'],
  sharpLeft: ['Ngoặt trái', 'Sharp left'],
  left: ['Rẽ trái', 'Turn left'],
  slightLeft: ['Chếch trái', 'Bear left'],
  keepRight: ['Đi về bên phải', 'Keep right'],
  keepLeft: ['Đi về bên trái', 'Keep left'],
  exitRight: ['Ra lối bên phải', 'Exit right'],
  exitLeft: ['Ra lối bên trái', 'Exit left'],
  merge: ['Nhập làn', 'Merge'],
  roundabout: ['Vào vòng xuyến', 'Enter the roundabout'],
  ferry: ['Lên phà', 'Board the ferry'],
  arrive: ['Đến nơi', 'Arrive'],
  arriveRight: ['Đích ở bên phải', 'Destination on the right'],
  arriveLeft: ['Đích ở bên trái', 'Destination on the left'],
};

const ARROWS: Record<Turn, [unicode: string, ascii: string]> = {
  straight: ['⬆', '^'], slightRight: ['↗', '/>'], right: ['➡', '>>'], sharpRight: ['↘', '>>>'],
  uturn: ['↩', 'U'], sharpLeft: ['↙', '<<<'], left: ['⬅', '<<'], slightLeft: ['↖', '<\\'],
  keepRight: ['↗', '/>'], keepLeft: ['↖', '<\\'], exitRight: ['↗', '/>'], exitLeft: ['↖', '<\\'],
  merge: ['⬆', '^'], roundabout: ['🔄', '(O)'], ferry: ['⛴', '~'],
  arrive: ['🏁', '(X)'], arriveRight: ['🏁', '(X)>'], arriveLeft: ['🏁', '<(X)'],
};

export const arrow = (type: number, style: ArrowStyle): string =>
  ARROWS[turnOf(type)][style === 'unicode' ? 0 : 1];

export function actionText(m: Maneuver, lang: Lang): string {
  const turn = turnOf(m.type);
  let text = PHRASE[turn][lang === 'vi' ? 0 : 1];
  if (turn === 'roundabout' && m.roundaboutExit) {
    text += lang === 'vi' ? `, lối ra ${m.roundaboutExit}` : `, exit ${m.roundaboutExit}`;
  }
  return text;
}

export function instructionText(m: Maneuver, lang: Lang): string {
  const action = actionText(m, lang);
  if (!m.street || turnOf(m.type).startsWith('arrive')) return action;
  const join = turnOf(m.type) === 'straight'
    ? lang === 'vi' ? 'trên' : 'on'
    : lang === 'vi' ? 'vào' : 'onto';
  return `${action} ${join} ${m.street}`;
}

export function stripAccents(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}
