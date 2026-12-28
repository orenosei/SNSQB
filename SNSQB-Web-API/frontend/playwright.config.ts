import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

// Cấu hình độc lập, không cần khởi động Vite, tải trình duyệt hoặc gọi mock.
if (existsSync(".env")) loadEnvFile(".env");
export default defineConfig({
  projects: [{name:"api-real",testDir:"./tests/api"}],
  workers:1, fullyParallel:false, retries:0, timeout:120000,
  use:{trace:"off",video:"off",screenshot:"off"},
  reporter:process.argv.includes("--list") ? [["list"]] : [["./tests/api/reporter.ts"]]
});
