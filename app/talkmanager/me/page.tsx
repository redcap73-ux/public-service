"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CustomerSplit from "../CustomerSplit";
import SetupDownload from "../plans/SetupDownload";
import { TalkManagerApiError, tmGet, tmPost, won } from "../api";
import {
  classifyTalkManagerApiFailure,
  parseCustomerSubscriptionPayload,
  type CustomerSubscriptionView,
} from "@/lib/talkmanager-customer-view";

type Profile = { name: string | null; email: string | null; emailVerified: boolean; phoneLast4: string | null; companyName: string | null };
type Subscription = CustomerSubscriptionView;
type Devices = { devices: Array<{ displayDeviceId: string; status: string; lastSeenAt: string | null; appVersion: string | null }> };
type Payments = { payments: Array<{ orderNo: string; amount: number; status: string; paidAt: string | null; testPayment: boolean }> };

function statusLabel(value: string | null | undefined) {
  const labels: Record<string, string> = {
    active: "이용 중",
    trialing: "무료 체험 중",
    expired: "만료",
    canceled: "취소",
    failed: "실패",
    paid: "결제 완료",
    pending: "대기",
    suspended: "이용 제한",
  };
  return value ? labels[value] ?? value : "-";
}

function daysBetween(from: string, to: string): number | null {
  const a = Date.parse(from);
  const b = Date.parse(to);
  if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return null;
  return Math.round((b - a) / 86_400_000);
}

export default function MePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [devices, setDevices] = useState<Devices | null>(null);
  const [payments, setPayments] = useState<Payments | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      tmGet<Profile>("/api/talkmanager/me"),
      tmGet<unknown>("/api/talkmanager/me/subscription"),
      tmGet<Devices>("/api/talkmanager/me/devices"),
      tmGet<Payments>("/api/talkmanager/me/payments"),
    ])
      .then(([nextProfile, nextSub, nextDevices, nextPayments]) => {
        const parsed = parseCustomerSubscriptionPayload(nextSub);
        if (!parsed) {
          setError("이용권 정보를 확인하지 못했습니다.");
          setProfile(nextProfile);
          setDevices(nextDevices);
          setPayments(nextPayments);
          return;
        }
        setProfile(nextProfile);
        setSubscription(parsed);
        setDevices(nextDevices);
        setPayments(nextPayments);
      })
      .catch((err: Error) => {
        if (err instanceof TalkManagerApiError && classifyTalkManagerApiFailure(err.code) === "session") {
          setError("세션이 만료되었습니다. 이메일 인증을 다시 진행해 주세요.");
          return;
        }
        setError(err.message);
      })
      .finally(() => setLoading(false));
  }, []);

  async function logout() {
    await tmPost("/api/talkmanager/auth/logout", {});
    window.location.href = "/talkmanager";
  }

  const current = subscription?.hasSubscription ? subscription.subscription : null;
  const totalDays = current ? daysBetween(current.startsOn, current.endsOn) : null;
  const ratio =
    current?.remainingDays != null && totalDays
      ? Math.max(0, Math.min(100, Math.round((current.remainingDays / totalDays) * 100)))
      : null;
  const planLabel = current ? (current.isTrial ? "무료 체험" : current.planCode) : "";
  const deviceCount = Array.isArray(devices?.devices) ? devices.devices.length : 0;

  return (
    <CustomerSplit
      title={profile?.name ? `${profile.name}님의 이용권` : "내 이용권"}
      aside={
        current ? (
          <div className="tm-price">
            <span>남은 기간</span>
            <b>{current.remainingDays == null ? "확인 필요" : `${current.remainingDays}일`}</b>
            {ratio == null ? null : (
              <div className="tm-bar" aria-hidden="true"><i style={{ width: `${ratio}%` }} /></div>
            )}
            <span>{planLabel} · {current.endsOn} 종료</span>
            <span style={{ marginTop: 10 }}><span className="tm-tag">{statusLabel(current.status)}</span></span>
          </div>
        ) : (
          <p className="tm-lead">{loading ? "이용권 정보를 불러오는 중입니다." : "이용권과 등록 PC, 결제내역을 확인합니다."}</p>
        )
      }
      points={
        current
          ? [
              `등록 PC ${deviceCount}대`,
              current.licenseValidUntil ? `인증서 유효 ${current.licenseValidUntil}까지` : "인증서 유효기간 확인 필요",
            ]
          : undefined
      }
    >
      <h2>내 이용권</h2>
      <p className="tm-sub">이용권 만료일은 계약 종료일이며, 인증서 유효기간과는 다릅니다.</p>
      {loading ? <p>이용권 정보를 불러오는 중입니다.</p> : null}
      {error ? (
        <div>
          <p className="tm-err" role="alert">{error}</p>
          <p><Link href="/talkmanager/login">이메일 인증이 필요합니다</Link></p>
        </div>
      ) : null}
      {subscription ? (
        <div className="tm-card">
          <h3>
            현재 이용권
            {current ? <span className="tm-tag">{statusLabel(current.status)}</span> : null}
          </h3>
          {!current ? (
            <p>이용권이 없습니다.</p>
          ) : (
            <dl>
              <dt>종류</dt><dd>{planLabel}</dd>
              <dt>시작일</dt><dd>{current.startsOn}</dd>
              <dt>계약 종료일</dt><dd>{current.endsOn}</dd>
              <dt>남은 기간</dt><dd>{current.remainingDays == null ? "확인 필요" : `${current.remainingDays}일`}</dd>
              <dt>계약금액</dt><dd>{won(current.contractAmount)}</dd>
              <dt>다음 결제</dt><dd>{current.nextBillingOn || "없음"}</dd>
              <dt>라이선스</dt><dd>{statusLabel(current.licenseStatus) === "-" ? "없음" : statusLabel(current.licenseStatus)}</dd>
              <dt>인증서 유효</dt><dd>{current.licenseValidUntil || "-"}</dd>
              <dt>갱신 필요</dt><dd>{current.refreshRequired ? "필요" : "해당 없음"}</dd>
            </dl>
          )}
        </div>
      ) : null}
      {!loading ? <SetupDownload mode="owned" /> : null}
      {devices ? (
        <div className="tm-card">
          <h3>등록 PC</h3>
          {!Array.isArray(devices.devices) || devices.devices.length === 0 ? <p>등록된 PC가 없습니다.</p> : devices.devices.map((device) => (
            <dl key={device.displayDeviceId}>
              <dt>PC 인증번호</dt><dd>{device.displayDeviceId}</dd>
              <dt>상태</dt><dd className={device.status === "active" ? "tm-ok" : undefined}>{statusLabel(device.status)}</dd>
              <dt>최근 접속</dt><dd>{device.lastSeenAt || "-"}</dd>
              <dt>프로그램 버전</dt><dd>{device.appVersion || "-"}</dd>
            </dl>
          ))}
        </div>
      ) : null}
      {profile ? (
        <div className="tm-card">
          <h3>사용자 정보</h3>
          <dl>
            <dt>이름</dt><dd>{profile.name}</dd>
            <dt>이메일</dt><dd>{profile.email} · {profile.emailVerified ? <span className="tm-ok">인증됨</span> : "미인증"}</dd>
            <dt>휴대전화</dt><dd>{profile.phoneLast4 ? `끝자리 ${profile.phoneLast4}` : "-"}</dd>
            <dt>회사명</dt><dd>{profile.companyName || "-"}</dd>
          </dl>
        </div>
      ) : null}
      {payments ? (
        <div className="tm-card">
          <h3>결제내역</h3>
          {!Array.isArray(payments.payments) || payments.payments.length === 0 ? <p>아직 결제한 적이 없습니다.</p> : payments.payments.map((payment) => (
            <p className="tm-pay" key={payment.orderNo}>
              <span>
                {payment.paidAt ? `${payment.paidAt} · ` : ""}{payment.orderNo} · {statusLabel(payment.status)}
                {payment.testPayment ? " · 테스트 결제" : ""}
              </span>
              <b>{won(payment.amount)}</b>
            </p>
          ))}
        </div>
      ) : null}
      <div className="tm-actions">
        <Link className="go" href="/talkmanager/plans">{current ? "이용권 연장" : "이용권 선택"}</Link>
        {profile ? <button className="link" type="button" onClick={() => void logout()}>로그아웃</button> : null}
      </div>
    </CustomerSplit>
  );
}
