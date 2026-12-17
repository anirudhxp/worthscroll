import { ToastHost } from "./toast";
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
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Geist:wght@100..900&display=swap"
        />
      </head>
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
