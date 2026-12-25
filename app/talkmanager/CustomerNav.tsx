"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const LINKS = [
  ["/", "소개"],
  ["/join", "등록"],
  ["/login", "인증"],
  ["/plans", "이용권"],
  ["/me", "내 이용권"],
] as const;

export default function CustomerNav() {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);

  // 모바일에서 메뉴가 가로로 넘칠 때 현재 페이지 메뉴가 보이도록 맞춥니다.
  useEffect(() => {
    const nav = navRef.current;
    const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !current) return;
    const left = current.offsetLeft - nav.offsetLeft;
    if (left < nav.scrollLeft || left + current.offsetWidth > nav.scrollLeft + nav.clientWidth) {
      nav.scrollLeft = left - 8;
    }
  }, [pathname]);

  return (
    <header className="tm-top">
      <strong>톡매니저</strong>
      <nav ref={navRef} aria-label="톡매니저 메뉴">
        {LINKS.map(([href, label]) => {
          const full = href === "/" ? "/talkmanager" : `/talkmanager${href}`;
          const current = pathname === full;
          return (
            <Link key={full} href={full} aria-current={current ? "page" : undefined}>
              {label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
