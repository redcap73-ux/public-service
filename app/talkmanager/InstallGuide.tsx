"use client";

import { useEffect, useState } from "react";
import { INSTALL_GUIDE_DOWNLOAD_URL, INSTALL_GUIDE_INFO_URL, INSTALL_GUIDE_PAGES } from "@/lib/talkmanager-install-guide";

/** 서버에 설치 가이드 PDF가 있는지. 확인 중이거나 실패하면 false라서 버튼이 보이지 않는다. */
export function useInstallGuide() {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let live = true;
    fetch(INSTALL_GUIDE_INFO_URL, { cache: "no-store" })
      .then((response) => response.json())
      .then((body: { ok?: boolean; data?: { available?: boolean } }) => {
        if (live) setAvailable(body?.ok === true && body.data?.available === true);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return available;
}

export function InstallGuideButton({ label = "설치 가이드 받기", wide = false }: { label?: string; wide?: boolean }) {
  return (
    <a className={wide ? "tm-guide-go tm-wide" : "tm-guide-go"} href={INSTALL_GUIDE_DOWNLOAD_URL} download>
      <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
        <path d="M12 3v12m0 0l-5-5m5 5l5-5M4 19h16" />
      </svg>
      {label}
    </a>
  );
}

/** 소개 화면: 등록하기 전에 받는 설치 가이드 카드 */
export default function InstallGuideCard() {
  if (!useInstallGuide()) return null;
  return (
    <div className="tm-guide">
      <span className="tm-guide-ico" aria-hidden="true">PDF</span>
      <div className="tm-guide-text">
        <strong>설치가 처음이신가요?</strong>
        <span>등록부터 설치까지 그림으로 따라 해요. {INSTALL_GUIDE_PAGES}쪽</span>
      </div>
      <InstallGuideButton />
    </div>
  );
}
