import "./globals.css";

export const metadata = {
  title: "VaultRAG — Enterprise Access-Control RAG",
  description: "Multi-department enterprise knowledge base where retrieval itself enforces permissions. Fictional demo data.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
