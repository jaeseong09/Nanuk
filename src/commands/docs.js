import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { parseSchema } from "../schema/parse-schema.js";
import { buildDatabaseDocs } from "../schema/build-database-docs.js";
import { buildErd } from "../schema/build-erd.js";
import { buildApiDocs } from "../schema/build-api-docs.js";
import { intro, outro, log, confirm, isCancel, cancel } from "@clack/prompts";

// 기존 preview 명령과 같은 순서로 현재 폴더의 스키마를 읽고 검사한다.
export default async function generateDocs() {
  try {
    const schemaText = await readFile(process.cwd() + "/schema.nanuk", "utf8");
    const tables = parseSchema(schemaText);

    // 파싱 실패 시 parseSchema가 오류를 안내하므로 여기서 중단한다.
    if (!tables) {
      return;
    }

    intro("문서 생성을 시작합니다.");

    const docsText = buildDatabaseDocs(tables);
    const erdText = buildErd(tables);
    const apiText = buildApiDocs(tables);
    // DB 표 → Mermaid ERD → API 사용법과 JSON 예시 순서로 한 파일에 저장한다.
    const documentText =
      docsText.trimEnd() +
      "\n\n## ERD\n\n```mermaid\n" +
      erdText +
      "\n```\n\n" +
      apiText;
    const outputPath = process.cwd() + "/nanuk.database.md";
    // SDK 생성 명령과 같은 방식으로 기존 파일의 재생성 여부를 확인한다.
    const docsExists = existsSync(outputPath);

    if (docsExists) {
      try {
        const docsAnswer = await confirm({
          message:
            "nanuk.database.md가 이미 있습니다.\n현재 스키마로 다시 생성할까요? 기존 파일의 수정 내용은 사라집니다.",
          initialValue: false,
        });

        if (isCancel(docsAnswer)) {
          cancel("문서 파일 생성을 취소했습니다");
          process.exitCode = 130;
          return;
        }

        if (docsAnswer) {
          await writeFile(outputPath, documentText, {
            encoding: "utf8",
            flag: "w",
          });
          log.success(`DB 명세서를 다시 생성했습니다: ${outputPath}`);
          outro("문서 파일 생성을 완료했습니다.");
        } else {
          log.info("재생성을 취소했습니다. 기존 파일은 유지됩니다.");
        }
      } catch (err) {
        log.error(`DB 명세서를 다시 생성하지 못했습니다. ${err.message}`);
        process.exitCode = 1;
        return;
      }
    } else {
      await writeFile(outputPath, documentText, {
        encoding: "utf8",
        flag: "wx",
      });
      log.success(`DB 명세서를 생성했습니다: ${outputPath}`);
      outro("문서 파일 생성을 완료했습니다.");
    }
  } catch (err) {
    process.exitCode = 1;
    if (err.code === "ENOENT") {
      log.error(
        "현재 폴더에 schema.nanuk 파일이 없습니다. 파일을 만든 뒤 다시 실행해 주세요.",
      );
    } else if (err.code === "EEXIST") {
      log.error(
        "nanuk.database.md 파일이 이미 있습니다. 기존 파일은 그대로 유지됩니다.",
      );
    } else {
      log.error(`DB 명세서 생성 중 오류가 발생했습니다. ${err.message}`);
    }
  }
}
