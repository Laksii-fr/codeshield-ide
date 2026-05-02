/** Map file extension → Monaco language id (supports `path/to/file.ext`). */
export function monacoLanguageFromFileName(filePath: string | null): string {
  if (!filePath) return "plaintext";
  const base =
    filePath.includes("/") || filePath.includes("\\")
      ? filePath.replace(/\\/g, "/").split("/").pop() ?? filePath
      : filePath;
  const ext = base.includes(".")
    ? base.slice(base.lastIndexOf(".") + 1).toLowerCase()
    : "";
  const map: Record<string, string> = {
    ts: "typescript",
    tsx: "typescript",
    js: "javascript",
    jsx: "javascript",
    mjs: "javascript",
    cjs: "javascript",
    json: "json",
    md: "markdown",
    mdx: "markdown",
    css: "css",
    scss: "scss",
    less: "less",
    html: "html",
    htm: "html",
    vue: "html",
    yaml: "yaml",
    yml: "yaml",
    xml: "xml",
    svg: "xml",
    sql: "sql",
    rs: "rust",
    go: "go",
    py: "python",
    rb: "ruby",
    php: "php",
    java: "java",
    kt: "kotlin",
    swift: "swift",
    c: "c",
    h: "c",
    cpp: "cpp",
    cc: "cpp",
    cxx: "cpp",
    hpp: "cpp",
    cs: "csharp",
    sh: "shell",
    bash: "shell",
    zsh: "shell",
    ps1: "powershell",
    dockerfile: "dockerfile",
    prisma: "plaintext",
  };
  return map[ext] ?? "plaintext";
}
