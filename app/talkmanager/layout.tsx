import type { Metadata } from "next";
import type { ReactNode } from "react";
import CustomerFooter from "./CustomerFooter";
import "./talkmanager-customer.css";

export const metadata: Metadata = {
  title: "톡매니저",
  description: "톡매니저 이용권 등록과 조회",
};

export default function TalkManagerCustomerLayout({ children }: { children: ReactNode }) {
  return (
    <div className="tm-c">
      {children}
      <CustomerFooter />
    </div>
  );
}
