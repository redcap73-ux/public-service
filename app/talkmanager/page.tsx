import Link from "next/link";
import CustomerNav from "./CustomerNav";
import InstallGuideCard from "./InstallGuide";
import PlansPreview from "./PlansPreview";

export default function TalkManagerHomePage() {
  return (
    <>
      <CustomerNav />
      <main className="tm-join">
        <section className="tm-offer">
          <p className="tm-brand">톡비서</p>
          <h1>Windows PC에서 쓰는 업무 자동화</h1>
          <p>카카오톡 PC 프로그램을 활용해 메시지와 첨부파일 발송을 돕습니다. 카카오 공식 서비스가 아닙니다. 카카오의 정책에 따라 카카오톡 계정 이용이 제한될 수 있습니다.</p>
          <PlansPreview />
          <ul>
            <li>엑셀 기반으로 대상자를 관리합니다</li>
            <li>명단과 메시지는 사용자 PC에서 처리합니다</li>
            <li>이용권 하나로 PC 1대에서 사용합니다</li>
            <li>소프트웨어 이용권 구독 방식입니다</li>
            <li>무료 체험을 제공할 수 있습니다</li>
          </ul>
        </section>
        <section className="tm-form">
          <h2>시작하기</h2>
          <p className="tm-sub">이메일 인증으로 등록하고, PC를 연결한 뒤 이용권을 선택합니다.</p>
          <div className="tm-terms">
            <dl>
              <dt>인증</dt>
              <dd>이메일 인증번호로 확인합니다. 비밀번호는 사용하지 않습니다.</dd>
              <dt>결제</dt>
              <dd>실제 PG 결제는 아직 연결되어 있지 않습니다. 일반 이용에서는 결제 준비 중으로 표시됩니다.</dd>
              <dt>체험</dt>
              <dd>무료 체험 기간과 제공 여부는 서버 설정을 따릅니다. 카드 등록은 필요하지 않습니다.</dd>
            </dl>
          </div>
          <p><Link className="go tm-wide" href="/talkmanager/join" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none", color: "#fff" }}>사용자 등록</Link></p>
          <p className="tm-alt">
            <span>이미 등록하셨나요?</span>
            <Link className="tm-alt-go" href="/talkmanager/login">이메일로 인증하기 <span aria-hidden="true">→</span></Link>
          </p>
          <InstallGuideCard />
        </section>
      </main>
    </>
  );
}
