(() => {
  const path = location.pathname;
  const savedView = location.protocol === "chrome-extension:";
  const owner = savedView ? new URLSearchParams(location.search).get("owner") : path.split("/")[1];
  if (!owner || !/^\w{1,15}$/.test(owner)) return;
  const storageKey = "list:" + owner.toLowerCase();
  const existing = document.getElementById("xfollow-local-panel");
  if (existing) {
    existing.dispatchEvent(new Event("expand"));
    return;
  }
  const host = document.createElement("div");
  host.id = "xfollow-local-panel";
  host.style.cssText = "position:fixed;right:12px;top:64px;z-index:2147483646";
  if (savedView) host.style.cssText = "margin:5vh auto;width:min(680px,94vw)";
  const root = host.attachShadow({mode:"closed"});
  root.innerHTML = `
    <style>
      *{box-sizing:border-box}
      section{width:min(348px,94vw);background:white;color:#162738;border:1px solid #d5e0e6;
        border-radius:18px;box-shadow:0 12px 40px #102b4526;font:14px/1.5 system-ui;overflow:hidden}
      header,article,nav,footer{display:flex;align-items:center;gap:8px}
      header{padding:12px 14px;background:#123c42;color:white}
      strong,article div{flex:1;min-width:0}
      button,input{font:inherit;border:1px solid #d8e3e7;background:white;color:inherit;border-radius:9px;padding:6px 10px}
      button{cursor:pointer}button:hover{background:#e7f3f1;color:#154943}
      header button{background:transparent;border:0;padding:4px 7px}
      main{padding:14px;max-height:calc(95vh - 120px);overflow:auto}
      p,small,footer{font-size:12px;color:#52697a;margin:6px 0 10px}
      nav button{flex:1;padding:6px 0;font-size:13px}
      .on{background:#086660;border-color:#086660;color:white}
      .tools{display:flex;gap:6px;margin:10px 0}
      input{flex:1;min-width:0}
      #order{font-size:13px}
      #rows{max-height:40vh;overflow:auto}
      article{padding:10px 0;border-bottom:1px solid #edf1f4}
      article div{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
      a{color:#006961;font-weight:600;text-decoration:none}
      a:hover{text-decoration:underline}
      small{display:block;margin:1px 0}
      footer{justify-content:space-between;margin:10px 0 0}
      section.mini{width:auto}.mini main{display:none}
      #saveState{color:#086660}
      section.saved{width:100%}
      .saved main{max-height:none}
      .saved #rows{max-height:60vh}
      .saved #fold{display:none}
    </style>
    <section><header><strong>回关筛选助手</strong><span style="font-size:12px;color:#bde5df">v${chrome.runtime.getManifest().version}</span><button id="fold">收起</button><button id="close" title="关闭并保留名单">✕</button></header>
    <main><b id="summary"></b><small id="saveState" role="status">读取本地名单中…</small><p id="hint"></p>
    <nav><button class="on">待核实</button><button>已回关</button><button>已跳过</button></nav>
    <div class="tools"><input type="search" placeholder="搜索昵称或 @账号" aria-label="搜索">
    <button id="order" title="按首次读取顺序切换排列" aria-pressed="true">倒序 ↓</button></div>
    <div id="rows"></div>
    <footer id="pager"><button id="prev">上一页</button><span></span><button id="next">下一页</button></footer>
    <footer>点击昵称到 X 主页核实并手动取关<button id="reset">清空名单</button></footer>
    </main></section>`;
  document.body.append(host);
  const get = selector => root.querySelector(selector);
  const tabs = [...root.querySelectorAll("nav button")];
  let page = 0;
  let request = 0;
  let minimized = false;
  let lastVisible = "";
  let searchTimer;
  let reversed = true;
  let timer;
  let closed = false;
  let revision = -1;
  let generation = 0;
  let busy = false;
  let mode = 0;
  if (savedView) get("section").classList.add("saved");
  function onChange(changes, area) {
    if (area !== "local" || !changes[storageKey]) return;
    const next = changes[storageKey].newValue;
    if (!next || next.generation !== generation) lastVisible = "";
    if (minimized) {
      generation = next?.generation ?? 0;
      return;
    }
    render();
  }
  async function save(action) {
    get("#saveState").textContent = "正在保存…";
    try {
      const reply = await chrome.runtime.sendMessage({storageKey, generation, ...action});
      if (reply?.stale) {
        lastVisible = "";
        await render();
        return;
      }
      if (!reply?.ok) throw Error("write failed");
      if (reply.unchanged) get("#saveState").textContent = "已保存到本地";
    } catch {
      lastVisible = "";
      get("#saveState").textContent = "保存失败，请检查扩展存储空间并重试。";
    }
  }
  async function render() {
    if (closed || minimized) return;
    const token = ++request;
    const query = get("input").value.trim().toLowerCase();
    try {
      const data = await chrome.runtime.sendMessage({type:"page", storageKey, page, mode, query, reversed});
      if (closed || minimized || token !== request) return;
      if (!data?.rows) throw Error("read failed");
      revision = data.revision;
      generation = data.generation;
      page = data.page;
      get("#saveState").textContent = data.updated
        ? "本地保存 · " + new Date(data.updated).toLocaleString()
        : "名单将自动保存在此浏览器";
      showPage(data, query);
    } catch {
      if (token === request) get("#saveState").textContent = "读取失败，请刷新页面后重试。";
    }
  }
  function showPage(data, query) {
    const total = data.counts.reduce((sum, count) => sum + count, 0);
    get("#pager span").textContent = (page + 1) + " / " + data.pages;
    get("#prev").disabled = page === 0;
    get("#next").disabled = page + 1 >= data.pages;
    tabs.forEach((tab, index) => {
      tab.classList.toggle("on", mode === index);
      tab.textContent = ["待核实", "已回关", "已跳过"][index] + " " + data.counts[index];
    });
    get("#summary").textContent = "@" + owner + " · 已读取 " + total + " 人";
    get("#hint").textContent = total === 0
      ? "请确认是自己的关注页，等待列表加载并手动向下滚动。"
      : "按首次读取顺序排列，仅含已读取的账号。未见回关标签的账号需到主页核实。" +
        (data.counts[1] ? "" : " 尚未识别到回关标签，请检查页面是否显示该标签。");
    if (savedView) get("#hint").textContent = "历史记录可能有变化。点击昵称核实，处理完可点「跳过」，也可随时恢复。";
    const rows = get("#rows");
    const fragment = document.createDocumentFragment();
    for (const person of data.rows) {
      const row = document.createElement("article");
      const info = document.createElement("div");
      const link = document.createElement("a");
      link.textContent = person.name || "@" + person.handle;
      link.href = "https://x.com/" + person.handle;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      const label = document.createElement("small");
      label.textContent = "@" + person.handle;
      info.append(link, label);
      const skip = document.createElement("button");
      skip.textContent = person.skipped ? "恢复" : "跳过";
      skip.onclick = () => {
        save({type:"skip", handle:person.handle, skipped:!person.skipped});
      };
      row.append(info, skip);
      fragment.append(row);
    }
    if (!fragment.childElementCount) fragment.append(query ? "没有匹配账号" : "暂无记录");
    rows.replaceChildren(fragment);
  }
  function scan() {
    if (location.pathname !== path || !host.isConnected) return closePanel();
    const profile = document.querySelector('a[data-testid="AppTabBar_Profile_Link"]');
    if (profile && profile.pathname.split("/")[1].toLowerCase() !== owner.toLowerCase()) {
      get("#hint").textContent = "请切换到当前登录账号自己的关注列表。";
      return;
    }
    if (busy || revision < 0 || document.hidden) return;
    const additions = [];
    for (const cell of document.querySelectorAll('[data-testid="primaryColumn"] [data-testid="UserCell"]')) {
      if (!cell.querySelector('[data-testid$="-unfollow"]')) continue;
      const lines = cell.innerText.split(/\n/).map(s => s.trim()).filter(Boolean);
      const account = [...cell.querySelectorAll("a[href]")].find(a =>
        a.origin === location.origin && /^\/\w{1,15}$/.test(a.pathname) &&
        lines.some(line => line.toLowerCase() === "@" + a.pathname.slice(1).toLowerCase()));
      if (!account) continue;
      const handle = account.pathname.slice(1);
      const mutual = Boolean(cell.querySelector('[data-testid="userFollowIndicator"]')) ||
        lines.some(line => /^(follows you|关注了你|正在关注你|關注了你|跟隨你|正在跟隨你|フォローされています)$/i.test(line));
      additions.push({handle, name:lines[0], mutual});
    }
    const signature = additions.map(row => row.handle + (row.mutual ? "+" : "-")).join(",");
    if (signature === lastVisible) return;
    lastVisible = signature;
    if (additions.length) {
      busy = true;
      save({type:"scan", additions}).finally(() => { busy = false; });
    }
  }
  function fold(value) {
    minimized = value;
    if (minimized) {
      request++;
      get("#rows").replaceChildren();
    } else {
      render();
    }
    get("section").classList.toggle("mini", minimized);
    get("#fold").textContent = minimized ? "展开" : "收起";
  }
  function closePanel() {
    closed = true;
    clearInterval(timer);
    clearTimeout(searchTimer);
    chrome.storage.onChanged.removeListener(onChange);
    host.remove();
  }
  host.addEventListener("expand", () => fold(false));
  get("#fold").onclick = () => fold(!get("section").classList.contains("mini"));
  get("#close").onclick = savedView ? () => window.close() : closePanel;
  get("#reset").onclick = () => {
    if (revision < 0 || !confirm("清空 @" + owner + " 的三类本地名单？此操作无法撤销。" +
        (savedView ? "" : "确认后会重新读取当前页面。"))) return;
    get("input").value = "";
    mode = 0;
    page = 0;
    save({type:"reset"});
  };
  tabs.forEach((tab, index) => tab.onclick = () => {
    mode = index;
    page = 0;
    render();
    get("#rows").scrollTop = 0;
  });
  const order = get("#order");
  order.onclick = () => {
    reversed = !reversed;
    page = 0;
    order.textContent = reversed ? "倒序 ↓" : "正序 ↑";
    order.setAttribute("aria-pressed", String(reversed));
    render();
    get("#rows").scrollTop = 0;
  };
  function goToPage(index) {
    page = index;
    get("#rows").scrollTop = 0;
    render();
  }
  get("#prev").onclick = () => goToPage(Math.max(0, page - 1));
  get("#next").onclick = () => goToPage(page + 1);
  get("input").oninput = () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => goToPage(0), 200);
  };
  chrome.storage.onChanged.addListener(onChange);
  render().then(() => {
    if (!closed && !savedView) {
      timer = setInterval(scan, 650);
      scan();
    }
  });
})();
