/** Build `/ide/{owner}/{repo}` from GitHub `owner/repo`. */
export function idePathFromFullName(fullName: string) {
  const [owner, repo] = fullName.split("/");
  if (!owner || !repo) return "/dashboard";
  return `/ide/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
}

export function fullNameFromIdeParams(owner: string, repo: string) {
  return `${decodeURIComponent(owner)}/${decodeURIComponent(repo)}`;
}
