"""Structure-only scraper. Logs in with SA_USER/SA_PASS from .env, saves a
sanitized page to reference/. Never prints credentials or page text."""
import re, sys, http.cookiejar, urllib.request, urllib.parse, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
env = dict(l.strip().split("=", 1) for l in (root/".env").read_text().splitlines() if "=" in l)
user, pw = env["SA_USER"], env["SA_PASS"]
base = "https://www.selfauthoring.com"
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
get = lambda p: op.open(base+p if p.startswith("/") else p).read().decode("utf8","replace")
def login():
    h = get("/Users/Account/AccessDenied?ReturnUrl=%2Fmywork")
    tok = re.search(r'__RequestVerificationToken"[^>]*value="([^"]+)"', h).group(1)
    data = urllib.parse.urlencode({"userNameOrEmail":user,"password":pw,"rememberMe":"false","__RequestVerificationToken":tok}).encode()
    return op.open(base+"/Users/Account/LogOn?ReturnUrl=%2Fmywork", data).read().decode("utf8","replace")
def sanitize(h):
    h = re.sub(r"(?is)<textarea([^>]*)>.*?</textarea>", r"<textarea\1></textarea>", h)
    h = re.sub(r'(?i)(<input[^>]*type="(?:text|email)"[^>]*?)value="[^"]*"', r'\1value=""', h)
    h = re.sub(r'(?i)__RequestVerificationToken"([^>]*)value="[^"]*"', r'__RequestVerificationToken"\1value=""', h)
    for s in (user, pw):
        h = re.sub(re.escape(s), "[REDACTED]", h, flags=re.I)
    return h
path = sys.argv[1] if len(sys.argv) > 1 else "/mywork"
html = login() if path == "/mywork" else (login(), get(path))[1]
if "LogOn" in html and 'name="password"' in html:
    msgs=[re.sub(r"\s+"," ",m).strip() for m in re.findall(r'(?is)(?:validation-summary|field-validation|alert)[^>]*>(.*?)<', html)]
    sys.exit("LOGIN FAILED: site says: "+(" | ".join(m for m in msgs if m)[:200] or "no message"))
out = root/"reference"/(path.strip("/").replace("/","_") or "index")
out = out.with_suffix(".html"); out.write_text(sanitize(html), encoding="utf8")
print("saved", out.name, len(html), "bytes")
print("title:", (re.search(r"(?is)<title>(.*?)</title>", html) or [0,""])[1].strip())
for href in sorted(set(re.findall(r'href="(/[^"#]*)"', html))): print("link", href)
