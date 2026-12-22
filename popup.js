document.querySelector("#version").textContent = "v" + chrome.runtime.getManifest().version;

document.querySelector("button").onclick = async () => {
  const note = document.querySelector("#note");
  try {
    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    const url = new URL(tab.url);
    if (url.origin !== "https://x.com" || !/^\/[\w]{1,15}\/following\/?$/i.test(url.pathname)) {
      note.textContent = "当前页面不匹配。请在 x.com 打开自己的个人资料，点击「正在关注」后重试。";
      return;
    }
    await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ["panel.js"]});
    window.close();
  } catch {
    note.textContent = "无法读取页面。请刷新 X 关注列表，等账号出现后重试。";
  }
};

async function countSaved(key) {
  const state = (await chrome.storage.local.get(key))[key];
  if (!state?.rows.length) return null;
  let pending = 0;
  for (const row of state.rows) {
    if (!row.mutual && !row.skipped) pending++;
  }
  return pending;
}

async function showSaved() {
  const saved = document.querySelector("#saved");
  const keys = await chrome.storage.local.getKeys();
  saved.replaceChildren();
  for (const key of keys) {
    if (!key.startsWith("list:")) continue;
    const pending = await countSaved(key);
    if (pending === null) continue;
    const owner = key.slice(5);
    const button = document.createElement("button");
    button.textContent = "@" + owner + " · 待核实 " + pending + " 人 →";
    button.onclick = () => chrome.tabs.create({url:chrome.runtime.getURL("saved.html?owner=" + encodeURIComponent(owner))});
    saved.append(button);
  }
  const title = document.createElement("small");
  title.textContent = saved.childElementCount ? "查看已保存名单" : "暂无本地名单，首次使用请打开关注页。";
  saved.prepend(title);
}
showSaved().catch(() => document.querySelector("#saved").textContent = "本地名单读取失败，请重试。");
