import { existsSync } from "node:fs";
import { log } from "@clack/prompts";

export default async function startDevServer() {
  const serverEntryUrl = new URL("../../dist/server/main.js", import.meta.url);

  const serverEntryExists = existsSync(serverEntryUrl);
  if (!serverEntryExists) {
    log.error(
      "서버 빌드 파일이 없습니다. Nanuk 소스 폴더에서 먼저 npx tsc를 실행해 주세요.",
    );
    process.exitCode = 1;
    return;
  }

  const serverModule = await import(serverEntryUrl.href);

  log.info("개발 서버를 시작합니다");

  await serverModule.default();
}
