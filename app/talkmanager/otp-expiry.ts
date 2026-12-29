/** 서버가 준 UTC 만료 시각을 PC 시간대와 관계없이 한국 시간으로 보여 준다. 예: '19:50' */
export function formatOtpExpiry(value: string | null | undefined): string {
  const time = value ? Date.parse(value) : Number.NaN;
  if (Number.isNaN(time)) return "확인 중";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(time));
}
