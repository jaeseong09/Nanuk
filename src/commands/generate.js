import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { parseSchema } from "../schema/parse-schema.js";
import { buildTypeScriptTypes } from "../schema/build-typescript-types.js";
import { buildTypeScriptClient } from "../schema/build-typescript-client.js";
import * as readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

// preview와 같은 방식으로 실행 폴더의 스키마를 읽고 검사한다.
export default async function generateTypes() {
  try {
    const schemaText = await readFile(process.cwd() + "/schema.nanuk", "utf8");
    const tables = parseSchema(schemaText);

    // 파싱 실패 시 parseSchema가 오류를 안내하므로 여기서 중단한다.
    if (!tables) {
      return;
    }

    // 다음 단계: 검증한 tables로 TypeScript 타입 문자열을 만든다.

    const typesText = buildTypeScriptTypes(tables);

    const clientText = buildTypeScriptClient();

    const generatedText = typesText + "\n" + clientText;

    const outputPath = process.cwd() + "/nanuk.generated.ts";

    const generatedExists = existsSync(outputPath);

    if (generatedExists) {
      const rl = readline.createInterface({ input, output });
      const controller = new AbortController();
      let cancelled = false;

      rl.on("SIGINT", () => {
        cancelled = true;
        process.exitCode = 130;
        controller.abort();
      });
      try {
        const generatedAnswer = await rl.question(
          "nanuk.generated.ts가 이미 있습니다.\n현재 스키마로 다시 생성할까요? 기존 파일의 수정 내용은 사라집니다. (y/N):",
          { signal: controller.signal },
        );

        if (generatedAnswer.trim().toLowerCase() === "y") {
          await writeFile(outputPath, generatedText, {
            encoding: "utf8",
            flag: "w",
          });
          console.log(`타입과 SDK 파일을 다시 생성했습니다: ${outputPath}`);
        } else {
          console.log("재생성을 취소했습니다. 기존 파일은 유지됩니다.");
        }
      } catch (err) {
        if (cancelled) {
          console.log("재생성을 취소했습니다. 기존 파일은 유지됩니다.");
          return;
        }
        console.error(
          "타입과 SDK 파일을 다시 생성하지 못했습니다.",
          err.message,
        );
        process.exitCode = 1;
        return;
      } finally {
        rl.close();
      }
    } else {
      await writeFile(outputPath, generatedText, {
        encoding: "utf8",
        flag: "wx",
      });
      console.log(`타입 파일을 생성했습니다: ${outputPath}`);
    }
  } catch (err) {
    process.exitCode = 1;
    if (err.code === "ENOENT") {
      console.error(
        "현재 폴더에 schema.nanuk 파일이 없습니다. 파일을 만든 뒤 다시 실행해 주세요.",
      );
    } else if (err.code === "EEXIST") {
      console.error(
        "nanuk.generated.ts 파일이 이미 있어 생성하지 않았습니다. 기존 파일은 그대로 유지됩니다.",
      );
    } else {
      console.error("스키마 처리 중 오류가 발생했습니다.", err.message);
    }
  }
}
