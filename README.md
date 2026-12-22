# XFollowCheck · X 回关筛选助手

Chrome 扩展，帮助你整理自己在 X 上关注的账号。手动滚动关注列表时，插件会根据页面上的回关标记，将已读取的账号分为待核实、已回关和已跳过。

## 安装与使用

1. 在本仓库点击 **Code → Download ZIP**，解压到固定目录。
2. 打开 `chrome://extensions/`，开启开发者模式，点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的文件夹。
3. 登录 X，进入个人资料 → 正在关注，点击插件图标 → 打开筛选面板，手动向下滚动。
4. 在「待核实」中点昵称打开主页，核实关系后自行决定是否取关。点「跳过」可移出待核实名单，在「已跳过」中可恢复。
5. 下次点击插件图标，选择已保存的账号即可继续。支持搜索昵称和用户名、按首次读取顺序正排或倒排，每页 30 人。

## 数据与权限

名单保存在当前浏览器配置的扩展本地存储中，按 X 用户名区分。更新时请覆盖原目录中的文件，再到扩展管理页点击重新加载并刷新 X 页面。卸载扩展会清除本地数据。

插件使用 activeTab 和 scripting 在你主动打开面板后读取当前关注页，使用 storage 保存名单。只统计已读取的账号。回关标签可能延迟显示，已保存的关系也可能过期。清空名单会删除该账号的三类记录，在线面板会重新读取当前可见账号。

## English

XFollowCheck is a Chrome extension for reviewing your X Following list. Download and extract the repository, enable Developer mode at `chrome://extensions/`, and choose **Load unpacked**. Select the directory containing `manifest.json`.

Open your own Following page on X, launch the extension and scroll manually. Review profiles missing a follow-back label before deciding whether to unfollow on X. You can skip or restore entries, search by name or handle, and reverse the order in which profiles were first seen.

Lists are stored locally per X handle. Open the extension popup to resume a saved list. Results cover only observed accounts and may be out of date. Reload the extension in place to update it. Uninstalling clears its local data.
