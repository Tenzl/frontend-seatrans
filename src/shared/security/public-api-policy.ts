export function isPublicApiAllowed(
  method: string,
  segments: string[],
): boolean {
  if (
    !segments.length ||
    segments.some(
      (value) =>
        !value ||
        value.includes("\\") ||
        /[/?#%]/.test(value) ||
        [...value].some((char) => char.charCodeAt(0) <= 32) ||
        value === "." ||
        value === "..",
    )
  )
    return false;
  const [version, ...parts] = segments;
  if (version !== "v1") return false;
  const path = parts.join("/");
  if (method === "GET" || method === "HEAD") {
    return (
      /^(?:provinces(?:\/active|\/search|\/\d+)?|ports(?:\/coverage|\/active|\/options|\/province\/\d+|\/\d+)?|offices\/active|service-types(?:\/active|\/\d+)?|image-types(?:\/public)?\/service-type\/\d+|gallery\/(?:images|page-image)|posts(?:\/latest|\/\d+)?|categories|commodity-types|commodities)$/.test(
        path,
      ) ||
      /^(?:auth\/me|auth\/oauth2\/google|auth\/oauth2\/callback\/google|inquiries\/user\/\d+)$/.test(
        path,
      ) ||
      /^inquiries\/[a-z-]+\/\d+\/(?:documents(?:\/by-type|\/\d+\/content)?|quote\.pdf)$/.test(
        path,
      )
    );
  }
  if (method === "POST")
    return /^(?:auth\/(?:login|register|logout)|posts\/\d+\/view|inquiries\/submissions\/prepare)$/.test(
      path,
    );
  if (method === "PATCH") return path === "auth/me";
  if (method === "DELETE") return path === "inquiries/batch";
  return method === "OPTIONS" && !parts.includes("admin");
}
