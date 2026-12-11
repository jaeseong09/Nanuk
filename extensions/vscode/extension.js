const vscode = require("vscode");

function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand("nanuk.applyConfigIcon", () =>
      applyConfigIcon(context),
    ),
  );
}

// 파일 아이콘 연결만 바꾼다. nanuk.config.json의 언어는 기본 JSON으로 유지한다.
async function applyConfigIcon(context) {
  const materialTheme = vscode.extensions.getExtension("pkief.material-icon-theme");
  const activeTheme = vscode.workspace.getConfiguration("workbench").get("iconTheme");
  if (!materialTheme || activeTheme !== "material-icon-theme") {
    void vscode.window.showWarningMessage(
      "설정 파일 아이콘 연결은 Material Icon Theme를 선택했을 때 사용할 수 있습니다. 현재 아이콘 테마는 그대로 유지됩니다.",
    );
    return;
  }

  try {
    const png = await vscode.workspace.fs.readFile(
      vscode.Uri.joinPath(context.extensionUri, "icons", "nanuk-file.png"),
    );
    // 기존 PNG를 그대로 담는다. 곰 그림을 다시 그리거나 픽셀을 수정하지 않는다.
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><image width="256" height="256" href="data:image/png;base64,${Buffer.from(png).toString("base64")}"/></svg>\n`;

    // Material Icon Theme의 사용자 아이콘은 extensions 폴더 안에 있어야 한다.
    // 버전이 붙은 확장 설치 폴더 밖에 두어 확장 업데이트 후에도 경로를 유지한다.
    const iconDir = vscode.Uri.joinPath(materialTheme.extensionUri, "..", "nanuk-file-icons");
    await vscode.workspace.fs.createDirectory(iconDir);
    await vscode.workspace.fs.writeFile(
      vscode.Uri.joinPath(iconDir, "nanuk-file.svg"),
      Buffer.from(svg),
    );

    // Material Icon Theme 문서에 따라 dist 폴더 기준의 확장자 없는 경로를 쓴다.
    const iconPath = "../../nanuk-file-icons/nanuk-file";
    const configuration = vscode.workspace.getConfiguration("material-icon-theme");
    const existing = configuration.inspect("files.associations")?.globalValue ?? {};

    // 다른 파일 연결은 보존하고 이 파일 이름 한 개만 등록한다.
    await configuration.update(
      "files.associations",
      { ...existing, "nanuk.config.json": iconPath },
      vscode.ConfigurationTarget.Global,
    );

    if (configuration.get("files.associations")?.["nanuk.config.json"] !== iconPath) {
      void vscode.window.showWarningMessage(
        "사용자 설정에 아이콘을 연결했지만 작업 공간의 아이콘 설정이 우선 적용 중입니다. 작업 공간의 material-icon-theme.files.associations에서 nanuk.config.json 항목을 확인해 주세요.",
      );
      return;
    }
    void vscode.window.showInformationMessage(
      "nanuk.config.json에 Nanuk 아이콘을 연결했습니다. 표시가 바뀌지 않으면 Developer: Reload Window를 실행해 주세요.",
    );
  } catch (err) {
    void vscode.window.showErrorMessage(
      `Nanuk 설정 파일 아이콘을 적용하지 못했습니다: ${err.message}`,
    );
  }
}

module.exports = { activate };
