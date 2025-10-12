// @ts-nocheck
import "./globals.css";

export const metadata = {
  title: "MedVoice",
  description:
    "A voice agent that explains labs, prescriptions, and doctor notes in clear language. Private, simple, and secure.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* ✅ Force light mode - inline script in head */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  document.documentElement.classList.remove('dark');
                  if (document.body) {
                    document.body.classList.remove('dark');
                  }
                  localStorage.removeItem('theme');
                  var s = document.createElement('style');
                  s.innerHTML = 'html, body { color-scheme: only light; }';
                  document.head.appendChild(s);
                } catch(e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-dvh bg-background text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}