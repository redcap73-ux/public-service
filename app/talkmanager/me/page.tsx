"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { COMPANY } from "../legal";
import CustomerSplit from "../CustomerSplit";
import SetupDownload from "../plans/SetupDownload";
import { TalkManagerApiError, tmGet, tmPost, won } from "../api";
import { deviceRows, formatSeen, inUseDevice, shortDeviceId, type CustomerDevice } from "./devices-view";
import {
  classifyTalkManagerApiFailure,
  parseCustomerSubscriptionPayload,
  type CustomerSubscriptionView,
} from "@/lib/talkmanager-customer-view";

type Profile = { name: string | null; email: string | null; emailVerified: boolean; phoneLast4: string | null; companyName: string | null };
type Subscription = CustomerSubscriptionView;
type Devices = { devices: CustomerDevice[] };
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
  const [deviceBusy, setDeviceBusy] = useState("");
  const [deviceNotice, setDeviceNotice] = useState("");
  const [deviceError, setDeviceError] = useState("");
  const [confirmRemove, setConfirmRemove] = useState("");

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

  async function reloadDevicesAndSubscription() {
    const [nextSub, nextDevices] = await Promise.all([
      tmGet<unknown>("/api/talkmanager/me/subscription"),
      tmGet<Devices>("/api/talkmanager/me/devices"),
    ]);
    const parsed = parseCustomerSubscriptionPayload(nextSub);
    if (parsed) setSubscription(parsed);
    setDevices(nextDevices);
  }

  async function switchTo(deviceRowId: string, label: string) {
    if (deviceBusy) return;
    setDeviceBusy(deviceRowId);
    setDeviceNotice("");
    setDeviceError("");
    setConfirmRemove("");
    try {
      await tmPost("/api/talkmanager/me/devices/switch", { deviceRowId });
      await reloadDevicesAndSubscription();
      setDeviceNotice(`${label}로 바꿨어요. 다른 PC는 [전송 시작] 때 "다른 PC에서 사용 중"으로 막혀요. 기간은 그대로예요.`);
    } catch (err) {
      setDeviceError(err instanceof Error ? err.message : "사용 PC를 바꾸지 못했습니다.");
    } finally {
      setDeviceBusy("");
    }
  }

  async function removeDevice(deviceRowId: string, label: string) {
    if (deviceBusy) return;
    setDeviceBusy(deviceRowId);
    setDeviceNotice("");
    setDeviceError("");
    try {
      await tmPost("/api/talkmanager/me/devices/remove", { deviceRowId });
      setConfirmRemove("");
      await reloadDevicesAndSubscription();
      setDeviceNotice(`${label}를 목록에서 뺐어요. 그 PC에서 다시 쓰려면 톡비서에서 같은 메일로 인증하면 돼요.`);
    } catch (err) {
      setDeviceError(err instanceof Error ? err.message : "PC를 목록에서 빼지 못했습니다.");
    } finally {
      setDeviceBusy("");
    }
  }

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
  const openStatuses = ["trialing", "active", "past_due", "cancel_scheduled"];
  const hasOpenSubscription = Boolean(current && openStatuses.includes(current.status));
  const rows = deviceRows(devices?.devices, hasOpenSubscription);
  const inUse = inUseDevice(rows);
  const deviceCount = rows.length;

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
              inUse ? `사용 중인 PC ${shortDeviceId(inUse.displayDeviceId)}` : `등록 PC ${deviceCount}대`,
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
              <dt>사용 중인 PC</dt><dd>{inUse ? <span className="tm-ok">{shortDeviceId(inUse.displayDeviceId)}</span> : "없음"}</dd>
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
        <div className="tm-card tm-pcs">
          <h3>
            등록된 PC
            <span className="tm-pcs-note">이용권은 한 번에 한 PC에서만 작동해요. 자유롭게 바꿀 수 있어요.</span>
          </h3>
          {rows.length === 0 ? <p>등록된 PC가 없습니다.</p> : null}
          <ul className="tm-pclist">
            {rows.map((device) => {
              const label = shortDeviceId(device.displayDeviceId);
              const busy = deviceBusy === device.id;
              return (
                <li key={device.id} className={device.inUse ? "on" : undefined}>
                  <div className="tm-pcinfo">
                    <b title={device.displayDeviceId}>{label}</b>
                    <span>마지막 사용 {formatSeen(device.lastSeenAt)} · 프로그램 {device.appVersion || "-"}</span>
                  </div>
                  {device.inUse ? <span className="tm-tag tm-inuse">사용 중</span> : null}
                  {device.canSwitch || device.canRemove ? (
                    <span className="tm-pcacts">
                      {device.canSwitch ? (
                        <button className="tm-pcbtn" type="button" disabled={Boolean(deviceBusy)} onClick={() => void switchTo(device.id, label)}>
                          {busy ? "바꾸는 중" : "이 PC로 바꾸기"}
                        </button>
                      ) : null}
                      {device.canRemove ? (
                        confirmRemove === device.id ? (
                          <span className="tm-pcconfirm">
                            <button className="tm-pcbtn warn" type="button" disabled={Boolean(deviceBusy)} onClick={() => void removeDevice(device.id, label)}>
                              {busy ? "빼는 중" : "목록에서 빼기 확인"}
                            </button>
                            <button className="link" type="button" disabled={Boolean(deviceBusy)} onClick={() => setConfirmRemove("")}>취소</button>
                          </span>
                        ) : (
                          <button
                            className="tm-pcbtn quiet"
                            type="button"
                            aria-label={`${label} 목록에서 빼기`}
                            disabled={Boolean(deviceBusy)}
                            onClick={() => setConfirmRemove(device.id)}
                          >
                            목록에서 빼기
                          </button>
                        )
                      ) : null}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {deviceNotice ? <p className="tm-ok tm-pcmsg" role="status">{deviceNotice}</p> : null}
          {deviceError ? <p className="tm-err" role="alert">{deviceError}</p> : null}
          <p className="tm-sub tm-pchelp">
            새 PC를 쓰려면 새 PC에 톡비서를 깔고 같은 메일로 인증하세요. 톡비서에서 [이 PC에서 사용하기]를 눌러도 돼요.
            직원 여러 명이 함께 쓰려면 단체 가입을 문의해 주세요.
          </p>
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
          <p className="tm-sub tm-pchelp" style={{ marginBottom: 0 }}>
            개인정보 삭제는 이메일로 요청해 주세요. <a href={`mailto:${COMPANY.email}`} style={{ display: "inline" }}>{COMPANY.email}</a>
          </p>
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
