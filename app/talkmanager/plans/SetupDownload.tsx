"use client";

import { useEffect, useState } from "react";

type SetupInfo =
  | { available: false }
  | { available: true; fileName: string; size: number; version: string; uploadedAt: string; downloadUrl: string };

function mb(size: number) {
  return `${(size / 1024 / 1024).toFixed(1)}MB`;
}

function day(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date(iso));
}

function isPhone() {
  return typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

const ArrowDown = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
    <path d="M12 3v12m0 0l-5-5m5 5l5-5M4 19h16" />
  </svg>
);

const RUN_STEPS = (
  <ol className="tm-setup-help">
    <li>받은 설치 파일을 실행해 설치합니다. &quot;Windows의 PC 보호&quot; 창이 뜨면 <b>추가 정보 → 실행</b>을 누릅니다.</li>
    <li>설치한 <b>톡매니저를 실행</b>하면 브라우저에 등록 화면이 열립니다.</li>
    <li>등록한 이메일로 인증을 마치면 이 화면으로 돌아와 이용권을 고를 수 있습니다.</li>
  </ol>
);

/**
 * 설치 파일 카드.
 * - full: PC 등록 전. 설치 → 프로그램 실행 → 인증 순서를 안내한다.
 * - compact: 이미 PC를 등록한 분. 새 버전 받기 링크만 작게 보인다.
 */
export default function SetupDownload({ mode }: { mode: "full" | "compact" }) {
  const [info, setInfo] = useState<SetupInfo | null>(null);
  const [phone, setPhone] = useState(false);
  const [got, setGot] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setPhone(isPhone());
    fetch("/api/talkmanager/setup", { cache: "no-store" })
      .then((response) => response.json())
      .then((body: { ok?: boolean; data?: SetupInfo }) => setInfo(body?.ok && body.data ? body.data : { available: false }))
      .catch(() => setInfo({ available: false }));
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  if (mode === "compact") {
    if (!info?.available || phone) return null;
    return (
      <p className="tm-setup-mini">
        <ArrowDown size={15} />
        <a href={info.downloadUrl} download>톡매니저 설치 파일 다시 받기</a>
        <span>{[info.version, mb(info.size), `${day(info.uploadedAt)} 올림`].filter(Boolean).join(" · ")}</span>
      </p>
    );
  }

  if (!info) return <p className="tm-note">설치 파일 정보를 확인하는 중입니다.</p>;

  if (phone) {
    return (
      <div className="tm-setup tm-setup-plain">
        <h3>PC에서 설치해 주세요</h3>
        <p className="tm-note">톡매니저는 Windows PC 프로그램이라 휴대폰에는 설치할 수 없습니다. 이 주소를 PC에서 열면 설치 파일을 받을 수 있습니다.</p>
        <button type="button" onClick={copy}>{copied ? "주소를 복사했습니다" : "PC에서 열 주소 복사"}</button>
      </div>
    );
  }

  if (!info.available) {
    return (
      <div className="tm-setup tm-setup-plain tm-setup-wait">
        <h3>설치 파일을 준비하고 있습니다</h3>
        <p className="tm-note">잠시 후 다시 확인해 주세요. 이미 설치했다면 톡매니저를 실행해 등록 화면에서 인증을 마쳐 주세요.</p>
      </div>
    );
  }

  return (
    <div className="tm-setup">
      <div className="tm-setup-head">
        <span className="tm-setup-ico"><ArrowDown size={24} /></span>
        <div>
          <h3>톡매니저 설치 파일</h3>
          <p className="tm-note">Windows 10 · 11 (64비트)</p>
        </div>
      </div>
      <ul className="tm-setup-meta">
        {info.version ? <li>버전<b>{info.version}</b></li> : null}
        <li>크기<b>{mb(info.size)}</b></li>
        <li>올린 날<b>{day(info.uploadedAt)}</b></li>
        <li>파일<b>{info.fileName}</b></li>
      </ul>
      <a className="go tm-wide" href={info.downloadUrl} download onClick={() => setGot(true)}>
        <ArrowDown />
        설치 파일 받기
      </a>
      {got ? (
        <p className="tm-ok" role="status">✓ 내려받기를 시작했습니다. 설치한 뒤 톡매니저를 실행해 주세요.</p>
      ) : null}
      {RUN_STEPS}
    </div>
  );
}
