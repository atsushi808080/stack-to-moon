# 全家照片同步

讓拿到家人專用連結的手機看到一樣的照片。照片先在手機上加密才送來，這裡看不到內容，鑰匙只在連結裡。

Cloudflare 接著這個專案：main 有更新，它就照最外層的 `wrangler.jsonc` 重新部署 `sync/worker.js`。
