/** @type {import('next').NextConfig} */

// 모든 화면에 공통으로 붙이는 보안 헤더
const commonSecurityHeaders = [
  // 한 번 HTTPS로 접속한 브라우저는 1년 동안 HTTP로 접속하지 않습니다.
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
  // 파일 종류를 추측해 실행하지 않게 합니다.
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
];

// 톡매니저 화면·API: 다른 사이트가 iframe으로 띄워 클릭을 유도하지 못하게 막습니다.
// (전자서명 화면은 외부에서 띄울 수도 있어 여기에는 넣지 않습니다.)
const talkManagerHeaders = [
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig = {
  serverExternalPackages: ['@napi-rs/canvas', 'pdfjs-dist'],
  // 'X-Powered-By: Next.js' 노출을 끕니다.
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/:path*', headers: commonSecurityHeaders },
      { source: '/talkmanager', headers: talkManagerHeaders },
      { source: '/talkmanager/:path*', headers: talkManagerHeaders },
      { source: '/api/talkmanager/:path*', headers: talkManagerHeaders },
    ];
  },
};

module.exports = nextConfig;
