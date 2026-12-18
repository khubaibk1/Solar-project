import Script from "next/script";
import "./globals.css";
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="min-h-full antialiased">
      <body className="min-h-screen">
        {children}
        <Script src="/guard.js" strategy="beforeInteractive" />
      </body>
    </html>
  );
}
