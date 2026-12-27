import { theme } from "@/theme";

export default function Home() {
  return (
    <main>
      <h1>{theme.title}</h1>
      <p>{theme.tagline}</p>
    </main>
  );
}
