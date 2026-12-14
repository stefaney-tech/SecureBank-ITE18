export default defineEventHandler(async (event) => {
  const path = getRequestURL(event).pathname;
  const method = getMethod(event);

  if (!/^\/api\/[a-zA-Z0-9/-]+$/.test(path))
    throw createError({ statusCode: 400 });

  if (
    method !== "GET" &&
    !getHeader(event, "content-type")?.startsWith("application/json")
  )
    throw createError({ statusCode: 415 });

  setResponseHeader(event, "Cache-Control", "private, no-store");

  const token = getCookie(event, "bankSession");
  const options = {
    sameSite: "strict",
    path: "/",
    secure: getRequestURL(event).protocol === "https:",
  };

  function save(value) {
    // A session cookie retains the signed token for the server to classify expired requests.
    const opts = value ? options : { ...options, maxAge: 0 };
    setCookie(event, "bankSession", value, { ...opts, httpOnly: true });
    const exp = value
      ? JSON.parse(
          Buffer.from(value.split(".")[1], "base64url").toString(),
        ).exp
      : 0;
    setCookie(
      event,
      "bankDeadline",
      value ? String(Math.round(exp * 1000)) : "",
      opts,
    );
  }

  const config = useRuntimeConfig(event);
  const apiBase =
    process.env.BANK_API ||
    process.env.NUXT_BANK_API ||
    config.bankApi ||
    "https://securebank-backend-d9fy.onrender.com";

  const response = await $fetch
    .raw(apiBase + path, {
      method,
      headers: token ? { Authorization: "Bearer " + token } : {},
      query: getQuery(event),
      body: method === "GET" ? undefined : await readBody(event),
      retry: 0,
      ignoreResponseError: true,
    })
    .catch(() => {
      throw createError({
        statusCode: 502,
        message: "Bank service unavailable",
      });
    });

  const data = response._data;
  const renewed = response.headers.get("x-access-token") || data?.accessToken;
  if (renewed) save(renewed);
  if (data?.accessToken) delete data.accessToken;

  if (
    (response.status === 401 &&
      !["/api/auth/login", "/api/auth/register"].includes(path)) ||
    path === "/api/auth/logout"
  )
    save("");

  if (!response.ok) setResponseStatus(event, response.status);

  if (response.headers.get("content-type")?.includes("application/pdf")) {
    setResponseHeader(event, "Content-Type", "application/pdf");
    setResponseHeader(
      event,
      "Content-Disposition",
      'attachment; filename="statement.pdf"',
    );
    return Buffer.from(await data.arrayBuffer());
  }

  return data;
});