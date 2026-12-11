import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import * as readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { parseSchema } from "../schema/parse-schema.js";
import { buildTypeScriptTypes } from "../schema/build-typescript-types.js";
import { buildTypeScriptClient } from "../schema/build-typescript-client.js";

// ── 전체 실행 흐름 ─────────────────────────────────────────────
export default async function generateTypes() {
  try {
    const projectDir = process.cwd();
    const schemaText = await readFile(resolve(projectDir, "schema.nanuk"), "utf8");
    const tables = parseSchema(schemaText);
    if (!tables) return;

    const configPath = resolve(projectDir, "nanuk.config.json");
    let outputDir;
    if (existsSync(configPath)) {
      outputDir = await readSdkOutputDir(configPath);
    } else {
      outputDir = await askSdkOutputDir();
    }
    // 질문 함수의 return만으로는 이 함수까지 끝나지 않으므로 취소를 확인한다.
    if (outputDir === null) return;

    const typesText = buildTypeScriptTypes(tables);
    const clientText = buildTypeScriptClient();
    const generatedText = typesText + "\n" + clientText;
    const outputPath = resolve(projectDir, outputDir, "nanuk.generated.ts");

    const written = await writeGeneratedSdk(outputPath, generatedText);
    if (!written) return;

    // SDK 저장에 성공한 뒤에만 설정을 저장한다.
    await saveSdkOutputDir(configPath, outputDir);
  } catch (err) {
    process.exitCode = 1;
    if (err.code === "ENOENT") {
      console.error(
        "현재 폴더에 schema.nanuk 파일이 없습니다. 파일을 만든 뒤 다시 실행해 주세요.",
      );
    } else {
      console.error(err.message);
    }
  }
}

// ── 저장된 설정 읽기 ───────────────────────────────────────────
async function readSdkOutputDir(configPath) {
  let savedConfigText;
  try {
    savedConfigText = await readFile(configPath, "utf8");
  } catch (err) {
    throw new Error(
      "nanuk.config.json을 읽지 못했습니다. 파일과 읽기 권한을 확인해 주세요.",
      { cause: err },
    );
  }

  let savedConfig;
  try {
    savedConfig = JSON.parse(savedConfigText);
  } catch (err) {
    throw new Error(
      "nanuk.config.json의 JSON 형식이 올바르지 않습니다. 따옴표와 쉼표를 확인해 주세요.",
      { cause: err },
    );
  }

  // 객체 확인 → 문자열 확인 → 빈 값 확인 순서로 검사해야 안전하게 접근할 수 있다.
  if (
    savedConfig === null ||
    typeof savedConfig !== "object" ||
    Array.isArray(savedConfig)
  ) {
    throw new Error("nanuk.config.json은 sdkOutputDir을 포함한 JSON 객체여야 합니다.");
  }

  const invalidPathMessage =
    "nanuk.config.json의 sdkOutputDir에는 비어 있지 않은 폴더 경로를 문자열로 입력해 주세요.";
  if (typeof savedConfig.sdkOutputDir !== "string") {
    throw new Error(invalidPathMessage);
  }
  const outputDir = savedConfig.sdkOutputDir.trim();
  if (outputDir === "") {
    throw new Error(invalidPathMessage);
  }
  return outputDir;
}

// ── 출력 폴더 질문과 공통 취소 처리 ────────────────────────────
async function askSdkOutputDir() {
  const answer = await askQuestion(
    "타입과 SDK를 어느 폴더에 생성할까요? (기본값: 현재 폴더): ",
    "출력 폴더 선택을 취소했습니다.",
  );
  if (answer === null) return null;
  return answer.trim() || ".";
}

// 정상 답변은 문자열, Ctrl+C 취소는 null을 반환한다. 입력 오류는 호출한 쪽으로 전달한다.
async function askQuestion(message, cancelMessage) {
  const rl = readline.createInterface({ input, output });
  const controller = new AbortController();
  rl.on("SIGINT", () => controller.abort());

  try {
    return await rl.question(message, { signal: controller.signal });
  } catch (err) {
    if (controller.signal.aborted) {
      console.log("\n" + cancelMessage);
      process.exitCode = 130;
      return null;
    }
    throw new Error("입력을 받지 못했습니다. 터미널에서 다시 실행해 주세요.", {
      cause: err,
    });
  } finally {
    rl.close();
  }
}

// ── SDK 저장 ──────────────────────────────────────────────────
// 실제 저장은 true, 재생성 거절 또는 Ctrl+C는 false를 반환한다.
async function writeGeneratedSdk(outputPath, generatedText) {
  const generatedExists = existsSync(outputPath);
  if (generatedExists) {
    const answer = await askQuestion(
      `${outputPath}가 이미 있습니다.\n현재 스키마로 다시 생성할까요? 기존 파일의 수정 내용은 사라집니다. (y/N): `,
      "재생성을 취소했습니다. 기존 파일은 유지됩니다.",
    );
    if (answer === null) return false;
    if (answer.trim().toLowerCase() !== "y") {
      console.log("재생성을 취소했습니다. 기존 파일은 유지됩니다.");
      return false;
    }
  }

  try {
    if (!generatedExists) {
      await mkdir(dirname(outputPath), { recursive: true });
    }
    // 처음 만드는 파일은 wx로 보호하고, 기존 파일은 동의한 경우에만 교체한다.
    await writeFile(outputPath, generatedText, {
      encoding: "utf8",
      flag: generatedExists ? "w" : "wx",
    });
  } catch (err) {
    throw new Error(
      `타입과 SDK 파일을 저장하지 못했습니다: ${outputPath}\n출력 경로와 쓰기 권한을 확인해 주세요. (${err.code ?? err.message})`,
      { cause: err },
    );
  }

  const action = generatedExists ? "다시 생성했습니다" : "생성했습니다";
  console.log(`타입과 SDK 파일을 ${action}: ${outputPath}`);
  return true;
}

// ── 최초 출력 경로 저장 ────────────────────────────────────────
async function saveSdkOutputDir(configPath, outputDir) {
  if (existsSync(configPath)) return;
  const configText = JSON.stringify({ sdkOutputDir: outputDir }, null, 2);
  try {
    await writeFile(configPath, configText, { encoding: "utf8", flag: "wx" });
  } catch (err) {
    throw new Error("SDK는 생성했지만 출력 경로 설정을 저장하지 못했습니다.", {
      cause: err,
    });
  }
}
