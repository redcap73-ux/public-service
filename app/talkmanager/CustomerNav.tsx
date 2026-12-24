"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/", "소개"],
  ["/join", "등록"],
  ["/login", "인증"],
  ["/plans", "이용권"],
  ["/me", "내 이용권"],
] as const;

export default function CustomerNav() {
  const pathname = usePathname();
  return (
    <header className="tm-top">
      <strong>톡매니저</strong>
      <nav aria-label="톡매니저 메뉴">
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
