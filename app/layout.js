import "./globals.css";
import Nav from "../components/Nav";

export const metadata = {
  title: "Content Notes",
  description: "Turn YouTube videos and transcripts into organized reference notes",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Nav />
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
