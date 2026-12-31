"use client";

import { useEffect, useState } from "react";
import { INSTALL_GUIDE_DOWNLOAD_URL, INSTALL_GUIDE_PAGES, INSTALL_GUIDE_VACCINE_PAGE } from "@/lib/talkmanager-install-guide";
import { InstallGuideButton, useInstallGuide } from "../InstallGuide";

type SetupInfo =
  | { available: false }
  | { available: true; fileName: string; size: number; version: string; uploadedAt: string; sha256?: string; downloadUrl: string };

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

/** 받은 파일이 원본과 같은지 확인하는 SHA-256 값과 확인 방법 */
function HashLine({ sha256, fileName }: { sha256?: string; fileName: string }) {
  if (!sha256) return null;
  return (
    <details className="tm-hash">
      <summary>파일 확인값 (SHA-256)</summary>
      <code>{sha256}</code>
      <span>
        받은 파일이 원본과 같은지 확인하려면 받은 폴더의 PowerShell에서{" "}
        <code>Get-FileHash {fileName}</code>를 실행해 Hash 값이 위와 같은지 보세요.
      </span>
    </details>
  );
}

const RUN_STEPS = (
  <ol className="tm-setup-help">
    <li>받은 설치 파일을 실행해 설치합니다. &quot;Windows의 PC 보호&quot; 창이 뜨면 <b>추가 정보 → 실행</b>을 누릅니다.</li>
    <li>설치한 <b>톡비서를 실행</b>하면 브라우저에 등록 화면이 열립니다.</li>
    <li>등록한 이메일로 인증을 마치면 이 화면으로 돌아와 이용권을 고를 수 있습니다.</li>
  </ol>
);

/** 저장 위치는 브라우저가 정하므로 사이트에서 바꿀 수 없다. 보통 위치와 확인 방법만 알려 준다. */
function SaveTip({ guide }: { guide: boolean }) {
  return (
    <p className="tm-setup-save">
      설치 파일은 보통 <b>&apos;다운로드&apos; 폴더</b>(C:\Users\사용자 이름\Downloads)에 저장됩니다. 실제 저장 위치는 브라우저 오른쪽 위
      다운로드 표시를 눌러 파일 옆 <b>&apos;폴더 열기&apos;</b>로 확인할 수 있습니다.{" "}
      {guide ? (
        <b>백신이 막으면 <a href={INSTALL_GUIDE_DOWNLOAD_URL} download>설치 가이드</a> {INSTALL_GUIDE_VACCINE_PAGE}쪽을 보세요.</b>
      ) : (
        <>백신이 막으면 폴더 전체가 아니라 <b>받은 설치 파일 하나만</b> 검사 예외에 넣어 주세요.</>
      )}
    </p>
  );
}

/**
 * 설치 파일 카드.
 * - full: PC 등록 전. 설치 → 프로그램 실행 → 인증 순서를 안내한다.
 * - owned: 이미 PC를 등록한 분(체험·이용권 포함). 재설치·새 PC용으로 한 줄 카드와 받기 버튼을 보여 준다.
 */
export default function SetupDownload({ mode }: { mode: "full" | "owned" }) {
  const [info, setInfo] = useState<SetupInfo | null>(null);
  const [phone, setPhone] = useState(false);
  const [got, setGot] = useState(false);
  const [copied, setCopied] = useState(false);
  const guide = useInstallGuide();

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

  if (!info) return <p className="tm-note">설치 파일 정보를 확인하는 중입니다.</p>;

  if (mode === "owned" && info.available && !phone) {
    return (
      <div className="tm-setup tm-setup-owned">
        <span className="tm-setup-ico"><ArrowDown size={22} /></span>
        <div className="tm-setup-owned-text">
          <h3>톡비서 설치 파일</h3>
          <p className="tm-note">
            {[info.version && `버전 ${info.version}`, mb(info.size), `${day(info.uploadedAt)} 올림`].filter(Boolean).join(" · ")}
            <br />
            다시 설치하거나 PC를 바꿀 때 받으세요.
          </p>
          <HashLine sha256={info.sha256} fileName={info.fileName} />
          <SaveTip guide={guide} />
        </div>
        <a className="go" href={info.downloadUrl} download>
          <ArrowDown />
          설치 파일 받기
        </a>
      </div>
    );
  }

  if (phone) {
    return (
      <div className="tm-setup tm-setup-plain">
        <h3>PC에서 설치해 주세요</h3>
        <p className="tm-note">톡비서는 Windows PC 프로그램이라 휴대폰에는 설치할 수 없습니다. 이 주소를 PC에서 열면 설치 파일을 받을 수 있습니다.</p>
        <button type="button" onClick={copy}>{copied ? "주소를 복사했습니다" : "PC에서 열 주소 복사"}</button>
      </div>
    );
  }

  if (!info.available) {
    return (
      <div className="tm-setup tm-setup-plain tm-setup-wait">
        <h3>설치 파일을 준비하고 있습니다</h3>
        <p className="tm-note">
          {mode === "owned"
            ? "새 설치 파일을 올리는 중입니다. 잠시 후 다시 확인해 주세요."
            : "잠시 후 다시 확인해 주세요. 이미 설치했다면 톡비서를 실행해 등록 화면에서 인증을 마쳐 주세요."}
        </p>
      </div>
    );
  }

  return (
    <div className="tm-setup">
      <div className="tm-setup-head">
        <span className="tm-setup-ico"><ArrowDown size={24} /></span>
        <div>
          <h3>톡비서 설치 파일</h3>
          <p className="tm-note">Windows 10 · 11 (64비트)</p>
        </div>
      </div>
      <ul className="tm-setup-meta">
        {info.version ? <li>버전<b>{info.version}</b></li> : null}
        <li>크기<b>{mb(info.size)}</b></li>
        <li>올린 날<b>{day(info.uploadedAt)}</b></li>
        <li>파일<b>{info.fileName}</b></li>
      </ul>
      <HashLine sha256={info.sha256} fileName={info.fileName} />
      <a className="go tm-wide" href={info.downloadUrl} download onClick={() => setGot(true)}>
        <ArrowDown />
        설치 파일 받기
      </a>
      {guide ? <InstallGuideButton wide label={`설치 가이드 받기 (PDF ${INSTALL_GUIDE_PAGES}쪽)`} /> : null}
      {got ? (
        <p className="tm-ok" role="status">✓ 내려받기를 시작했습니다. 설치한 뒤 톡비서를 실행해 주세요.</p>
      ) : null}
      <SaveTip guide={guide} />
      {RUN_STEPS}
    </div>
  );
}
