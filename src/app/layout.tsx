import { ToastHost } from "./toast";
import { GeistSans } from "geist/font/sans";
import "./globals.css";
export const metadata = {
  title: "WorthScroll",
  description: "Made by humans. Worth your time.",
  referrer: "strict-origin-when-cross-origin",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={GeistSans.className}
      suppressHydrationWarning
    >
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.theme==='light'?'light':'dark'}catch{}",
          }}
        />
        {children}
        <ToastHost />
      </body>
    </html>
  );
}
