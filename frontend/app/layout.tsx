import localFont from "next/font/local";
import "./globals.css";

const outfit = localFont({ src: "./fonts/Outfit.ttf", weight: "100 900" });
const display = localFont({
  src: "./fonts/DMSerifDisplay.ttf",
  variable: "--display",
});

export const metadata = {
  title: "AgriQueue | Procurement portal",
  icons: { icon: { url: "/crop.svg", type: "image/svg+xml", sizes: "any" } },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={outfit.className + " " + display.variable}>
        {children}
      </body>
    </html>
  );
}
