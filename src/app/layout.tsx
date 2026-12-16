import { GeistSans } from "geist/font/sans";
import "./globals.css";
export const metadata = {
  title: "WorthScroll",
  description: "Made by humans. Worth your time.",
  referrer: "strict-origin-when-cross-origin",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.className} suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.theme||'system'}catch{}",
          }}
        />
        {children}
      </body>
    </html>
  );
}
