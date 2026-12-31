"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import CustomerSplit from "../CustomerSplit";
import PurchaseConsentBox from "../PurchaseConsentBox";
import { NO_CONSENT, consentDone, type PurchaseConsent } from "../purchase-consent";
import { TalkManagerApiError, tmPost, won } from "../api";
import {
  classifyTalkManagerApiFailure,
  parseCheckoutPreparedPayload,
  parseCheckoutPreviewPayload,
  type CheckoutPreviewView,
} from "@/lib/talkmanager-customer-view";

type Preview = CheckoutPreviewView;

type Prepared = Preview & { orderNo: string | null; prepared: boolean };

function CheckoutInner() {
  const params = useSearchParams();
  const plan = params.get("plan") || "M1";
  const [preview, setPreview] = useState<Preview | null>(null);
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [consent, setConsent] = useState<PurchaseConsent>(NO_CONSENT);
  const [consentErr, setConsentErr] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");

  useEffect(() => {
    tmPost<unknown>("/api/talkmanager/checkout/preview", { planCode: plan })
      .then((data) => {
        const parsed = parseCheckoutPreviewPayload(data);
        if (!parsed) {
          setError("결제 정보를 확인하지 못했습니다.");
          return;
        }
        setPreview(parsed);
      })
      .catch((err: Error) => {
        if (err instanceof TalkManagerApiError && classifyTalkManagerApiFailure(err.code) === "session") {
          setError("세션이 만료되었습니다. 이메일 인증을 다시 진행해 주세요.");
          return;
        }
        if (err instanceof TalkManagerApiError && classifyTalkManagerApiFailure(err.code) === "device") {
          setError("PC 등록이 완료되지 않았습니다.");
          return;
        }
        setError(err.message);
      });
  }, [plan]);

  async function prepare() {
    setError("");
    if (!consentDone(consent)) {
      setConsentErr(true);
      return;
    }
    try {
      const data = await tmPost<unknown>("/api/talkmanager/checkout/prepare", { planCode: plan });
      const parsed = parseCheckoutPreparedPayload(data);
      if (!parsed) {
        setError("결제 준비 정보를 확인하지 못했습니다.");
        return;
      }
      setPrepared(parsed);
    } catch (err) {
      setError(err instanceof TalkManagerApiError ? err.message : "결제 신청을 준비하지 못했습니다.");
    }
  }

  async function pay(scenario: "success" | "fail" | "cancel") {
    if (!prepared?.orderNo) return;
    setError("");
    setResult("");
    try {
      const data = await tmPost<{ message?: string; subscription?: { endsOn: string } }>("/api/talkmanager/checkout/mock", {
        orderNo: prepared.orderNo,
        scenario,
      });
      setResult(data.message || "테스트 결제가 완료되었습니다. 실제 결제금액은 청구되지 않습니다.");
    } catch (err) {
      setError(err instanceof TalkManagerApiError ? err.message : "테스트 결제를 처리하지 못했습니다.");
    }
  }

  async function requery() {
    if (!prepared?.orderNo) return;
    try {
      const data = await tmPost<{ message?: string }>("/api/talkmanager/checkout/requery", { orderNo: prepared.orderNo });
      setResult(data.message || "결제 결과를 다시 확인했습니다.");
    } catch (err) {
      setError(err instanceof TalkManagerApiError ? err.message : "결제 결과를 조회하지 못했습니다.");
    }
  }

  return (
    <CustomerSplit
      title="결제 신청"
      step={3}
      aside={
        <div className="tm-price">
          <span>결제 예정 금액</span>
          <b>{preview ? won(preview.quote.salePrice) : "확인 중"}</b>
          <span>{preview ? `${preview.quote.months}개월 이용권 · VAT 포함` : "VAT 포함"}</span>
        </div>
      }
      points={["카드번호는 입력하지 않습니다", "이용권 하나로 PC 1대에서 사용합니다"]}
    >
        <h2>결제 신청</h2>
        <p className="tm-sub">카드번호는 입력하지 않습니다. 실제 PG 결제는 아직 연결되지 않았습니다.</p>
        {error ? <p className="tm-err" role="alert">{error}</p> : null}
        {!preview && !error ? <p>결제 정보를 불러오는 중입니다.</p> : null}
        {preview ? (
          <>
            <div className="tm-terms">
              <dl>
                <dt>이용권</dt><dd>{preview.quote.months}개월</dd>
                <dt>정상가격</dt><dd>{won(preview.quote.listPrice)}</dd>
                <dt>할인금액</dt><dd>{won(preview.quote.discountAmount)}</dd>
                <dt>결제 예정</dt><dd>{won(preview.quote.salePrice)} · VAT 포함</dd>
                <dt>사용자</dt><dd>{preview.user.name} · {preview.user.email}</dd>
                <dt>등록 PC</dt><dd>{preview.device.displayDeviceId}</dd>
              </dl>
            </div>
            {preview.currentTrial ? (
              <div className="tm-banner">
                현재 무료 체험 종료일 {preview.currentTrial.endsOn}. {preview.conversionPolicy?.summary}
              </div>
            ) : null}
            <p className="tm-note">정기결제와 카드 등록은 아직 제공되지 않습니다.</p>
            {!preview.payment.mockEnabled ? (
              <div className="tm-pg">
                <b>결제 준비 중</b>
                <p className="tm-note">{preview.payment.message}</p>
              </div>
            ) : (
              <div className="tm-banner">테스트 결제 환경입니다. 실제 금액은 청구되지 않습니다.</div>
            )}
            <PurchaseConsentBox
              value={consent}
              error={consentErr}
              onChange={(next) => {
                setConsent(next);
                if (consentDone(next)) setConsentErr(false);
              }}
            />
            <button className="go tm-wide" type="button" onClick={() => void prepare()}>
              {preview.payment.mockEnabled ? "테스트 결제 준비" : "결제 준비 상태 확인"}
            </button>
          </>
        ) : null}
        {prepared?.payment.mockEnabled && prepared.orderNo ? (
          <div className="tm-card">
            <h3>테스트 결제</h3>
            <p>주문 {prepared.orderNo}</p>
            <p>테스트 결제금액 {won(prepared.quote.salePrice)}</p>
            <div className="tm-row">
              <button className="go" type="button" onClick={() => void pay("success")}>결제 성공 테스트</button>
              <button type="button" onClick={() => void pay("fail")}>결제 실패 테스트</button>
              <button className="link" type="button" onClick={() => void pay("cancel")}>결제 취소 테스트</button>
              <button type="button" onClick={() => void requery()}>결과 다시 조회</button>
              <button type="button" onClick={() => { setPrepared(null); setResult(""); setError(""); }}>새 테스트 주문 준비</button>
            </div>
          </div>
        ) : null}
        {prepared && !prepared.payment.mockEnabled ? <p className="tm-note">일반 서비스에서는 결제를 완료할 수 없습니다.</p> : null}
        {result ? (
          <div className="tm-card">
            <p className="tm-ok">{result}</p>
            <p><Link href="/talkmanager/me">내 이용권 보기</Link></p>
          </div>
        ) : null}
    </CustomerSplit>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<p>결제 화면을 불러오는 중입니다.</p>}>
      <CheckoutInner />
    </Suspense>
  );
}
