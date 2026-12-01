export function getTypeScriptType(column) {
  let typeScriptType;

  if (column.type === "int" || column.type === "auto") {
    typeScriptType = "number";
  }

  if (column.type === "text" || column.type.startsWith("varchar(")) {
    typeScriptType = "string";
  }

  if (!column.notNull && column.type !== "auto") {
    typeScriptType = typeScriptType + " | null";
  }
  return typeScriptType;
}

function buildTableType(table) {
  const columnTypeLines = table.columns.map((column) => {
    const typeScriptType = getTypeScriptType(column);
    const columnName = JSON.stringify(column.name);
    return `    ${columnName}: ${typeScriptType};`;
  });

  const columnsText = columnTypeLines.join("\n");

  return `{\n${columnsText}\n  }`;
}

function buildCreateInputType(table) {
  const inputColumns = table.columns.filter((column) => {
    return column.type !== "auto";
  });

  const columnTypeLines = inputColumns.map((column) => {
    const typeScriptType = getTypeScriptType(column);
    const columnName = JSON.stringify(column.name);
    const optionalMarker = column.notNull ? "" : "?";

    return `    ${columnName}${optionalMarker}: ${typeScriptType};`;
  });
  const columnsText = columnTypeLines.join("\n");

  return `{\n${columnsText}\n  }`;
}

export function buildTypeScriptTypes(tables) {
  const tableTypeBlocks = tables.map((table) => {
    const tableName = JSON.stringify(table.tableName);
    const tableType = buildTableType(table);

    return `  ${tableName}: ${tableType};`;
  });

  const createInputBlocks = tables.map((table) => {
    const tableName = JSON.stringify(table.tableName);
    const tableType = buildCreateInputType(table);

    return `  ${tableName}: ${tableType};`;
  });

  const updateInputBlocks = tables.map((table) => {
    const tableName = JSON.stringify(table.tableName);
    const tableType = buildUpdateInputType(table);

    return `  ${tableName}: ${tableType};`;
  });

  const tablesText = tableTypeBlocks.join("\n");

  const createInputsText = createInputBlocks.join("\n");
  const updateInputsText = updateInputBlocks.join("\n");

  return `export type Tables = {
${tablesText}
};

export type CreateInputs = {
${createInputsText}
};

export type UpdateInputs = {
${updateInputsText}
};
`;
}

export function buildUpdateInputType(table) {
  const inputColumns = table.columns.filter((column) => {
    return column.type !== "auto";
  });

  const columnTypeLines = inputColumns.map((column) => {
    const typeScriptType = getTypeScriptType(column);
    const columnName = JSON.stringify(column.name);

    return `    ${columnName}?: ${typeScriptType};`;
  });
  const columnsText = columnTypeLines.join("\n");

  return `{\n${columnsText}\n  }`;
}
