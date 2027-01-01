import { redirect } from "next/navigation";

// 첫 주소(/)만 톡비서 소개 화면으로 임시 이동(307)합니다. 동의 화면(/signpage, /sign)은 이 이동과 관계없습니다.
export default function Home() {
  redirect("/talkmanager");
}
