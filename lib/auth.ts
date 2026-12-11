export function safeRedirectPath(next: string | null | undefined): string {
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.includes("\\") ||
    /[\x00-\x1f\x7f]/.test(next)
  ) {
    return "/";
  }
  try {
    const url = new URL(next, "http://localhost");
    return url.origin === "http://localhost" ? next : "/";
  } catch {
    return "/";
  }
}
