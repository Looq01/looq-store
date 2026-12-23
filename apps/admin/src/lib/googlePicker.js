/**
 * Google Picker (https://developers.google.com/drive/picker). Loaded on demand, only when an owner chooses a sheet:
 * the CSP allows apis.google.com / docs.google.com for exactly this. Files picked here are granted to OUR app under the
 * non-sensitive drive.file scope (that is why `appId` = the Google Cloud project number is required).
 */
const GAPI = "https://apis.google.com/js/api.js";
const SHEET_MIME = "application/vnd.google-apps.spreadsheet";
let gapiLoading = null;
let pickerLoading = null;

function loadGapi() {
  if (typeof window !== "undefined" && window.gapi?.load) return Promise.resolve();
  if (!gapiLoading) {
    gapiLoading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = GAPI;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { gapiLoading = null; s.remove(); reject(new Error("Couldn't load Google's file picker. Check your connection or ad-blocker, then try again.")); };
      document.head.appendChild(s);
    });
  }
  return gapiLoading;
}

function loadPickerLib() {
  if (window.google?.picker) return Promise.resolve();
  if (!pickerLoading) {
    pickerLoading = loadGapi().then(() => new Promise((resolve, reject) => {
      const fail = () => { pickerLoading = null; reject(new Error("Google's file picker didn't start. Please try again.")); };
      window.gapi.load("picker", { callback: resolve, onerror: fail, ontimeout: fail, timeout: 15000 });
    }));
    pickerLoading.catch(() => { pickerLoading = null; });
  }
  return pickerLoading;
}

/** Opens the picker; resolves { id, name, url } for the chosen spreadsheet, or null when cancelled. */
export async function pickSpreadsheet({ accessToken, apiKey, appId }) {
  await loadPickerLib();
  const g = window.google.picker;
  return new Promise((resolve) => {
    const sheets = new g.DocsView(g.ViewId.SPREADSHEETS).setMimeTypes(SHEET_MIME).setIncludeFolders(true).setSelectFolderEnabled(false);
    const picker = new g.PickerBuilder()
      .addView(sheets)
      .addView(new g.DocsView(g.ViewId.SPREADSHEETS).setMimeTypes(SHEET_MIME).setOwnedByMe(true))
      .setOAuthToken(accessToken)
      .setDeveloperKey(apiKey)
      .setAppId(String(appId))
      .setOrigin(window.location.origin)
      .setTitle("Choose your products sheet")
      .setCallback((data) => {
        if (data[g.Response.ACTION] === g.Action.PICKED) {
          const d = (data[g.Response.DOCUMENTS] || [])[0] || {};
          resolve(d[g.Document.ID] ? { id: d[g.Document.ID], name: d[g.Document.NAME] || "", url: d[g.Document.URL] || "" } : null);
        } else if (data[g.Response.ACTION] === g.Action.CANCEL) resolve(null);
      })
      .build();
    picker.setVisible(true);
  });
}
