import { defineConfig } from 'vite';

// GitHub Pages 網址是 https://<帳號>.github.io/CareBridge_official/，所以 base 要設成 repo 名稱。
// 之後改用自己的網域時，把 BASE_PATH 設成 '/'。
export default defineConfig({
  base: process.env.BASE_PATH || '/CareBridge_official/',
});
