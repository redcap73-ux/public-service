// 동의 링크를 잘못 연 고객도 보는 화면이라, 첫 화면(톡비서)으로 가는 버튼은 두지 않습니다.
export default function NotFound() {
  return (
    <main style={{ minHeight: "100vh", boxSizing: "border-box", display: "grid", placeItems: "center", padding: "2rem" }}>
      <div style={{ textAlign: "center", wordBreak: "keep-all" }}>
        <h1 style={{ fontSize: "1.7rem", margin: "0 0 0.9rem" }}>페이지를 찾을 수 없습니다</h1>
        <p style={{ fontSize: "1.06rem", lineHeight: 1.7, color: "#334155", margin: 0 }}>
          받으신 링크를 다시 확인해 주세요.
          <br />
          주소의 일부가 빠졌을 수 있습니다.
        </p>
        <p style={{ fontSize: "0.95rem", lineHeight: 1.6, color: "#64748b", margin: "1.3rem 0 0" }}>
          계속 열리지 않으면
          <br />
          링크를 보낸 담당자에게 문의해 주세요.
        </p>
      </div>
    </main>
  );
}
