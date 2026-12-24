/**
 * The arithmetic behind two desk helpers (components/desk/tools.tsx; docs/desk-parity/SPEC.md S30). Pure text in, text
 * out: nothing here reads the evidence. A value that cannot be read gives null, and the window says what to type.
 *
 * Check: node --experimental-strip-types tools/desk-parity/helpers-check.mjs
 */
/** A 24-hour time as seconds: "03:41", "0341" or, as most evidence prints it, "03:41:09". */
const secs = (t: string): number | null => {
  const m = t.trim().match(/^(\d{1,2})[:.]?(\d{2})(?:[:.](\d{2}))?$/);
  return m && +m[1] < 24 && +m[2] < 60 && +(m[3] ?? 0) < 60 ? +m[1] * 3600 + +m[2] * 60 + +(m[3] ?? 0) : null;
};
const two = (n: number) => String(n).padStart(2, "0");
/** Seconds are printed only when one was typed. */
const clock = (s: number, withSecs: boolean) => `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}${withSecs ? `:${two(s % 60)}` : ""}`;
const hasSecs = (t: string) => /\d[:.]\d{2}[:.]\d{2}\s*$/.test(t);
const DAY = 86400;

/**
 * "03:41" at "+02:00" is "01:41 UTC". The offset is the one printed beside the time: +02:00, -0530, +2, UTC+2, or Z.
 * No place on Earth is outside -12:00 to +14:00, so an offset beyond that (or with minutes over 59) is a typing slip
 * and gets no answer rather than a confident wrong one.
 */
export function toUtc(time: string, offset: string): string | null {
  const t = secs(time);
  const o = offset.trim().match(/^(?:z|(?:utc|gmt)?\s*(?:([+\-\u2212])(\d{1,2})(?::?(\d{2}))?)?)$/i);
  if (t === null || !o || !offset.trim()) return null;
  const off = o[1] ? (o[1] === "+" ? 1 : -1) * (+o[2] * 60 + +(o[3] ?? 0)) : 0;
  if (+(o[3] ?? 0) > 59 || off < -720 || off > 840) return null;
  const u = t - off * 60;
  return `${clock(((u % DAY) + DAY) % DAY, hasSecs(time))} UTC${u < 0 ? ", the day before" : u >= DAY ? ", the next day" : ""}`;
}

/** "05:49" to "06:00" is "11 minutes". A second time earlier than the first is read as the next day, and says so. */
export function gap(from: string, to: string): string | null {
  const a = secs(from), b = secs(to);
  if (a === null || b === null) return null;
  const d = b >= a ? b - a : b - a + DAY;
  const m = Math.floor(d / 60), h = Math.floor(m / 60), s = d % 60;
  const sec = hasSecs(from) || hasSecs(to) ? ` ${s} ${s === 1 ? "second" : "seconds"}` : "";
  return `${m} ${m === 1 ? "minute" : "minutes"}${sec}${h ? ` (${h} h ${m % 60} min${sec && ` ${s} s`})` : ""}${b < a ? ", taking the second time as the next day" : ""}`;
}

// ponytail: a "host or address" is any run of letters and digits with a dot inside, wherever it stands in the text
// (in brackets, in quotes, after a scheme inside a query string), so "3.5" in a sentence is defanged too. The learner
// pastes indicators here, not prose; parse URLs properly if that changes. A name that ends in a file type and has no
// scheme and no path is a file, not a host, and is left alone. `zip` and `mov` are not in the list: both are real
// top-level domains, and a file name defanged by mistake costs less than a link left live.
const FILE = /\.(exe|dll|sys|msi|scr|bat|cmd|ps1|psm1|vbs|vbe|js|jse|wsf|hta|lnk|iso|img|vhd|rar|7z|gz|tar|cab|jar|pdf|docx?|docm|xlsx?|xlsm|pptx?|rtf|one|txt|log|csv|json|xml|ya?ml|ini|conf|html?|php|aspx?|py|sh|eml|msg|png|jpe?g|gif|bmp|tmp|dat|bin|evtx|pcap)$/i;
const dots = (host: string) => host.replace(/\./g, "[.]");
const hostDots = (s: string) => s.replace(/((?:[a-z][a-z0-9+-]*:\/\/)?)((?:[\w-]+\.)+[\w-]+)([/?#][^\s"'<>]*)?/gi, (all, scheme: string, host: string, path = "") =>
  !scheme && !path && FILE.test(host) ? all : scheme + dots(host) + (path as string).replace(/(:\/\/)((?:[\w-]+\.)+[\w-]+)/g, (_: string, sl: string, h: string) => sl + dots(h)));
/** "https://evil.example.com/a" becomes "hxxps://evil[.]example[.]com/a": nobody can click it by accident. */
export const defang = (s: string) => hostDots(s.replace(/\bhttp(s?):\/\//gi, (_, x: string) => `hxxp${x.toLowerCase()}://`));
/** The reverse, as the answer check itself reads a defanged value (backend/app/soc.py `_norm`). */
export const refang = (s: string) => s.replace(/\[([.:@])\]/g, "$1").replace(/\bhxxp(s?):\/\//gi, (_, x: string) => `http${x.toLowerCase()}://`);

export function demo(): void {
  const ok = (c: boolean, m: string) => { if (!c) throw new Error(m); };
  ok(toUtc("03:41", "+02:00") === "01:41 UTC" && toUtc("23:30", "-0530") === "05:00 UTC, the next day" && toUtc("01:00", "+2") === "23:00 UTC, the day before" && toUtc("06:00", "Z") === "06:00 UTC", "toUtc");
  ok(lookalike("CloudTech Solutions", ["LearnTech", "CloudTech Solutions Enterprise"]) === "CloudTech Solutions Enterprise" && !lookalike("Apex", ["Apex", "Apexia"]), "lookalike");
  ok(toUtc("25:00", "+01:00") === null && toUtc("03:41", "two") === null, "toUtc refuses what it cannot read");
  ok(toUtc("03:41:09", "+02:00") === "01:41:09 UTC" && toUtc("03:41", "UTC+2") === "01:41 UTC" && toUtc("03:41", "utc") === "03:41 UTC" && toUtc("23:59:59", "-00:30") === "00:29:59 UTC, the next day" && toUtc("12:00", "+14:00") === "22:00 UTC, the day before" && toUtc("12:00", "-12") === "00:00 UTC, the next day", "toUtc: seconds, the UTC prefix, the widest real offsets");
  ok([["03:41", "+25:00"], ["03:41", "+99"], ["03:41", "+02:75"], ["03:41", "+14:30"], ["03:41", "-12:01"], ["03:41", ""], ["03:41:60", "Z"]].every(([t, o]) => toUtc(t, o) === null), "toUtc refuses an offset no place has");
  ok(gap("05:49:10", "06:00:00") === "10 minutes 50 seconds" && gap("04:31:00", "06:00:30") === "89 minutes 30 seconds (1 h 29 min 30 s)" && gap("05:49", "06:00:00") === "11 minutes 0 seconds", "gap with seconds");
  ok(gap("05:49", "06:00") === "11 minutes" && gap("04:31", "06:00") === "89 minutes (1 h 29 min)" && gap("23:50", "00:10") === "20 minutes, taking the second time as the next day" && gap("x", "06:00") === null, "gap");
  const url = "https://evil.example.com/a";
  ok(defang(url) === "hxxps://evil[.]example[.]com/a" && refang(defang(url)) === url, "defang a link");
  ok(defang("203.0.113.58 and login.example.com/x.php") === "203[.]0[.]113[.]58 and login[.]example[.]com/x.php", "defang leaves the path alone");
  ok(defang("Blocked. Next step.") === "Blocked. Next step.", "a full stop is not a host");
  ok(defang("(https://evil.example.com/a)") === "(hxxps://evil[.]example[.]com/a)" && defang('"https://evil.example.com"') === '"hxxps://evil[.]example[.]com"' && defang("<https://evil.example.com/a.b>") === "<hxxps://evil[.]example[.]com/a.b>" && defang("see [evil.example.com], then") === "see [evil[.]example[.]com], then", "defang a wrapped link");
  ok(defang("https://a.example.com/r?u=https://b.example.net/x.php") === "hxxps://a[.]example[.]com/r?u=hxxps://b[.]example[.]net/x.php", "defang a link inside a query string");
  ok(defang("HTTPS://Evil.Example.com") === "hxxps://Evil[.]Example[.]com" && refang("HXXPS://Evil[.]Example[.]com") === "https://Evil.Example.com", "the scheme in capitals");
  ok(defang("invoice.pdf.exe from C:\\Users\\a\\update.ps1") === "invoice.pdf.exe from C:\\Users\\a\\update.ps1" && defang("http://files.example/invoice.pdf.exe") === "hxxp://files[.]example/invoice.pdf.exe" && defang("https://report.pdf") === "hxxps://report[.]pdf" && defang("evil.zip") === "evil[.]zip", "a file name is left alone; a host is not");
  ok(defang("user@mail.example.com 203.0.113.58:8080") === "user@mail[.]example[.]com 203[.]0[.]113[.]58:8080", "an address and a port");
}

/** The learner's own client whose name is nearly, but not, this teaching case's ("CloudTech Solutions" and "CloudTech Solutions Enterprise"). */
export const lookalike = (tenant: string, mine: string[]) => {
  const t = tenant.toLowerCase();
  return mine.find((n) => { const m = n.toLowerCase(); return m !== t && (m.startsWith(`${t} `) || t.startsWith(`${m} `)); });
};
