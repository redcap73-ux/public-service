/**
 * 이용료 인상 안내.
 * 마감일까지 가입한 분은 해지 전까지 지금 가격이 유지되고, 다음 날부터 새로 가입하는 분은 새 가격을 냅니다.
 * 날짜와 새 가격만 바꾸면 이용권 화면의 글이 따라 바뀝니다.
 * 마감일이 지나거나 서버 가격이 이미 새 가격 이상이면 안내는 저절로 사라집니다.
 */

export type PriceChange = {
  /** 지금 가격으로 가입할 수 있는 마지막 날(YYYY-MM-DD, 한국 날짜) */
  lastDay: string;
  /** 다음 날부터 새로 가입하는 분의 월 이용료(VAT 포함) */
  newPrice: number;
};

export const PRICE_CHANGE: PriceChange = { lastDay: "2027-03-31", newPrice: 13200 };

export type PriceNotice = {
  /** 카드에 굵게: 마감일까지 가입하면 계속 지금 가격 */
  keep: string;
  /** keep을 두 줄로 나눈 것: 언제까지 / 무엇이 */
  keepWhen: string;
  keepWhat: string;
  /** 카드에 작게: 다음 날부터 새 가격 */
  next: string;
  /** 왼쪽 안내 줄 */
  point: string;
  /** 절약 상자: 매달 아끼는 금액 / 1년 금액과 새 가격보다 몇 % 싼지 */
  save: string;
  saveMore: string;
};

/** 안내가 없을 때 왼쪽 안내 줄 */
export const PRICE_KEEP_POINT = "해지 전까지 가입한 달의 가격 그대로";

const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;

function parseDay(day: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return null;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** today가 마감일 안이고 새 가격이 지금보다 높을 때만 안내를 돌려줍니다. */
export function priceNotice(today: Date, current: number | undefined, change: PriceChange = PRICE_CHANGE): PriceNotice | null {
  const last = parseDay(change.lastDay);
  if (!last || !current || !(change.newPrice > current)) return null;
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (day > last) return null;
  const from = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
  const sameYear = day.getFullYear() === last.getFullYear();
  const lastText = `${sameYear ? "" : `${last.getFullYear()}년 `}${last.getMonth() + 1}월 ${last.getDate()}일`;
  const keepWhen = `${last.getFullYear()}년 ${last.getMonth() + 1}월 ${last.getDate()}일까지 가입하면`;
  const keepWhat = `이어서 쓰는 동안 계속 ${won(current)}`;
  const diff = change.newPrice - current;
  const percent = Math.round((diff / change.newPrice) * 100);
  return {
    keep: `${keepWhen} ${keepWhat}`,
    keepWhen,
    keepWhat,
    save: `지금 가입하면 매달 ${won(diff)} 아껴요`,
    saveMore: `1년이면 ${won(diff * 12)} · ${from.getMonth() + 1}월 가격보다 ${percent}% 저렴`,
    next: `${from.getMonth() + 1}월 ${from.getDate()}일부터 새로 가입하면 월 ${won(change.newPrice)}`,
    point: `${lastText}까지 가입하면 계속 월 ${won(current)}`,
  };
}
