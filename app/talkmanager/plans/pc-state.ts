/**
 * 이용권 화면의 PC 등록 상태.
 * - checking: 확인 중
 * - active: 로그인돼 있고 이 계정에 PC 등록 완료
 * - nologin: 이 브라우저에 인증 세션이 없음(만료 포함). 이미 설치·등록했어도 여기서는 알 수 없음
 * - none: 로그인은 됐지만 PC 등록 전
 * - unknown: 확인 실패(막지 않음)
 */
export type PcState = "checking" | "active" | "nologin" | "none" | "unknown";

/** 설치 안내가 필요한 상태(이용권 선택을 막음). */
export function needsPcSetup(pc: PcState): boolean {
  return pc === "none" || pc === "nologin";
}

/**
 * 왼쪽 단계 표시(0 정보 입력 · 1 이메일 인증 · 2 PC 연결 · 3 이용권 선택)에서 지금 단계.
 * 확인 중에는 단계를 숨겨, 다 끝난 것처럼 보였다가 바뀌지 않게 한다.
 */
export function planStep(pc: PcState): number | undefined {
  if (pc === "checking") return undefined;
  if (pc === "nologin") return 1;
  if (pc === "none") return 2;
  return 3;
}

/** 톡비서 프로그램의 '이용권 신청'에서 열었는지(주소에 from=app). */
export function openedFromApp(search: string): boolean {
  return new URLSearchParams(search).get("from") === "app";
}

/**
 * 큰 설치 카드를 보여 줄지.
 * 톡비서에서 열었는데 브라우저 인증만 없는 경우는 이미 설치된 PC이므로 설치 카드 대신 인증 안내만 보여 준다.
 */
export function showSetupCard(pc: PcState, fromApp: boolean): boolean {
  if (!needsPcSetup(pc)) return false;
  return !(fromApp && pc === "nologin");
}

/**
 * 톡비서에서 연장하러 왔는데 이 브라우저에 로그인이 없으면, 이용권 화면 대신 인증 화면으로 바로 보낸다.
 * (사이트에서 직접 온 방문자는 가격을 둘러볼 수 있게 그대로 둔다.)
 */
export function sendToLoginFirst(pc: PcState, fromApp: boolean): boolean {
  return fromApp && pc === "nologin";
}

/** 상태 확인 API 실패를 화면 상태로 바꾼다. */
export function pcStateFromFailure(kind: string): PcState {
  if (kind === "session") return "nologin";
  if (kind === "device") return "none";
  return "unknown";
}
