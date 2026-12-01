export function buildTypeScriptClient() {
  return `export function createClient(baseUrl: string){
    const apiBaseUrl = baseUrl.replace(/[/]+$/, "");

    async function getRows<T extends keyof Tables>(tableName: T) : Promise<Tables[T][]>{
      const url = apiBaseUrl + "/" + encodeURIComponent(tableName);
      const response =  await fetch(url);
      
      if(!response.ok){
      throw new Error(\`목록 조회에 실패했습니다. HTTP 상태 코드: \${response.status}\`);
      }

      return await response.json()
    }

    async function createRow<T extends keyof Tables>(tableName: T, data:CreateInputs[T]) : Promise<{ id: number }>{
      const url = apiBaseUrl + "/" + encodeURIComponent(tableName);

      const response =  await fetch(url,{
        method : "POST",
        headers : {"Content-Type" : "application/json"},
        body : JSON.stringify(data)
      });

      if(!response.ok){
      throw new Error(\`데이터 생성에 실패했습니다. HTTP 상태 코드: \${response.status}\`);
      }

      return await response.json()
    }

    async function updateRow<T extends keyof Tables>(tableName: T,id: number,data: UpdateInputs[T]):Promise<{ id: number }>{
      const url = apiBaseUrl + "/" + encodeURIComponent(tableName) + "/" + id;

      const response =  await fetch(url,{
        method : "PATCH",
        headers : {"Content-Type" : "application/json"},
        body : JSON.stringify(data)
      });

      if(!response.ok){
        throw new Error(\`데이터 수정에 실패했습니다. HTTP 상태 코드: \${response.status}\`);
      }
      return await response.json()
    }

    async function deleteRow<T extends keyof Tables>(tableName: T, id: number): Promise<{ id: number }> {
      const url = apiBaseUrl + "/" + encodeURIComponent(tableName) + "/" + id;
      const response = await fetch(url, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("데이터 삭제에 실패했습니다. HTTP 상태 코드: " + response.status);
      }

      return await response.json();
    }

    return {getRows,createRow,updateRow,deleteRow}
  } 
  `;
}
