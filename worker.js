// Serialize read-modify-write operations across all open panels.
let queue = Promise.resolve();
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !/^list:\w{1,15}$/.test(message.storageKey)) return;
  queue = queue.then(() => update(message)).then(respond, () => respond({error:true}));
  return true;
});

async function update(message) {
  const key = message.storageKey;
  const data = await chrome.storage.local.get(key);
  const state = data[key] ?? {revision:0, generation:0, rows:[]};
  if (message.type === "page") return pageOf(state, message);
  if (message.generation !== state.generation) return {stale:true};
  const rows = new Map(state.rows.map(row => [row.handle.toLowerCase(), row]));
  let changed = false;
  switch (message.type) {
    case "reset":
      rows.clear();
      state.generation++;
      break;
    case "skip": {
      const row = rows.get(message.handle.toLowerCase());
      if (!row) return {stale:true};
      row.skipped = message.skipped;
      break;
    }
    case "scan":
      for (const person of message.additions) {
        if (!/^\w{1,15}$/.test(person.handle)) continue;
        const id = person.handle.toLowerCase();
        const previous = rows.get(id);
        if (!previous) {
          rows.set(id, {...person, skipped:false});
          changed = true;
        } else if (person.mutual && !previous.mutual) {
          previous.mutual = true;
          changed = true;
        }
      }
      break;
    default:
      throw Error("Unknown operation");
  }
  if (message.type === "scan" && !changed) return {ok:true, unchanged:true};
  state.rows = [...rows.values()];
  state.updated = Date.now();
  state.revision++;
  await chrome.storage.local.set({[key]:state});
  return {ok:true};
}

// Keep the full legacy record scoped to one request. Only send a page to the UI.
function pageOf(state, message) {
  const size = 30;
  const counts = [0, 0, 0];
  const query = message.query.trim().toLowerCase();
  const rows = [];
  let matches = 0;
  const offset = message.page * size;
  for (let i = 0; i < state.rows.length; i++) {
    const index = message.reversed ? state.rows.length - 1 - i : i;
    const row = state.rows[index];
    const group = row.skipped ? 2 : row.mutual ? 1 : 0;
    counts[group]++;
    if (group !== message.mode) continue;
    if (query && !(row.name + " @" + row.handle).toLowerCase().includes(query)) continue;
    if (matches >= offset && rows.length < size) rows.push(row);
    matches++;
  }
  const pages = Math.max(1, Math.ceil(matches / size));
  if (message.page >= pages) return pageOf(state, {...message, page:pages - 1});
  return {counts, rows, pages, page:message.page, updated:state.updated,
    revision:state.revision, generation:state.generation};
}
