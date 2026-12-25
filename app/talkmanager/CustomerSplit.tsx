import type { ReactNode } from "react";
import CustomerNav from "./CustomerNav";

const STEPS = ["정보 입력", "이메일 인증", "PC 연결", "이용권 선택"] as const;

type Props = {
  title: ReactNode;
  lead?: ReactNode;
  /** 0부터 시작하는 현재 단계. 생략하면 단계 표시를 숨깁니다. STEPS.length 이상이면 모두 완료로 표시합니다. */
  step?: number;
  /** 왼쪽 패널의 큰 숫자 영역 등 페이지별 내용 */
  aside?: ReactNode;
  /** 왼쪽 패널 하단 안내 문구. 모바일에서는 숨깁니다. */
  points?: ReactNode[];
  children: ReactNode;
};

export default function CustomerSplit({ title, lead, step, aside, points, children }: Props) {
  return (
    <>
      <CustomerNav />
      <main className="tm-join">
        <section className="tm-offer">
          <p className="tm-brand">톡매니저</p>
          <h1>{title}</h1>
          {lead ? <p className="tm-lead">{lead}</p> : null}
          {aside}
          {step == null ? null : (
            <ol className="tm-steps" aria-label="진행 단계">
              {STEPS.map((label, index) => (
                <li
                  key={label}
                  className={index < step ? "done" : index === step ? "on" : undefined}
                  aria-current={index === step ? "step" : undefined}
                >
                  {label}
                </li>
              ))}
            </ol>
          )}
          {points && points.length > 0 ? (
            <ul className="tm-points">
              {points.map((point, index) => (
                <li key={index}>{point}</li>
              ))}
            </ul>
          ) : null}
        </section>
        <section className="tm-form">{children}</section>
      </main>
    </>
  );
}
