/** Approximate GitHub language colors for the bar (fallback: neutral). */
export const GITHUB_LANG_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  HTML: "#e34c26",
  CSS: "#663399",
  SCSS: "#c6538c",
  Vue: "#41b883",
  Python: "#3572A5",
  Rust: "#dea584",
  Go: "#00ADD8",
  Ruby: "#701516",
  PHP: "#4F5D95",
  C: "#555555",
  "C++": "#f34b7d",
  "C#": "#178600",
  Java: "#b07219",
  Kotlin: "#A97BFF",
  Swift: "#F05138",
  Shell: "#89e051",
  Dockerfile: "#384d54",
  Makefile: "#427819",
  Markdown: "#083fa1",
  JSON: "#292929",
  YAML: "#cb171e",
  Lua: "#000080",
  Haskell: "#5e5086",
  Scala: "#c22d40",
  Dart: "#00B4AB",
  Elixir: "#6e4a7e",
  Clojure: "#db5855",
  Jupyter: "#DA5B0B",
};

export function languageColor(name: string) {
  return GITHUB_LANG_COLORS[name] ?? "#6e7681";
}
