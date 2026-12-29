/**
 * Keeps the 15-minute sign-in fresh.
 *
 * Without this, a page opened with an expired sign-in sends all its requests, has every one
 * rejected with 401, renews, and sends them all again. The cookie is HttpOnly, so its expiry
 * cannot be read here; the time of the last renewal is remembered instead.
 */
const RENEWED_AT = "session-renewed-at";
const RENEW_AFTER_MS = 14 * 60 * 1000; // a minute before the server's 15
const NEVER_RENEW_FIRST = /\/auth\/(login|refresh|logout)/;

export function createSession({ requestRenewal, storage, now = Date.now }) {
  let inFlight = null;
  let gaveUp = false;

  const markRenewed = () => {
    gaveUp = false;
    storage().setItem(RENEWED_AT, String(now()));
  };

  /** Renew the sign-in. Callers at the same moment share one request. */
  const renew = () => {
    inFlight ??= requestRenewal()
      .then(markRenewed)
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  };

  /**
   * Call before a request. Never throws and never signs anyone out: if renewing fails the
   * request is sent anyway, and the server's answer decides what happens next.
   */
  const renewIfDue = async (url = "") => {
    if (gaveUp || NEVER_RENEW_FIRST.test(url) || !storage().getItem("user")) return;
    const age = now() - Number(storage().getItem(RENEWED_AT) || 0);
    if (age >= 0 && age < RENEW_AFTER_MS) return;
    try {
      await renew();
    } catch {
      gaveUp = true; // until a renewal or sign-in succeeds
    }
  };

  return { markRenewed, renew, renewIfDue };
}
