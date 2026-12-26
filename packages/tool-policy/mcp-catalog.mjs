// Transport is injected by a trusted server adapter. This module never connects or invokes tools.
export async function discoverMcpTools(client){
 if(!client||typeof client.listTools!=='function')throw new TypeError('MCP client required');
 const catalog=[],seen=new Set(),cursors=new Set();
 let cursor;
 for(let page=0;page<10;page++){
  const result=await client.listTools(cursor===undefined?{}:{cursor});
  if(!Array.isArray(result?.tools)||result.tools.length>100)throw new Error('Invalid MCP tool page');
  for(const tool of result.tools){
   if(typeof tool?.name!=='string'||!/^[A-Za-z0-9_.-]{1,128}$/.test(tool.name)||seen.has(tool.name))throw new Error('Invalid or duplicate tool name');
   seen.add(tool.name);
   catalog.push({name:tool.name,description:typeof tool.description==='string'?tool.description.slice(0,1000):'',authorized:false,zeroCostVerified:false,source:'mcp'});
  }
  cursor=result.nextCursor;
  if(cursor===undefined)return catalog;
  if(typeof cursor!=='string'||cursor.length>2048||cursors.has(cursor))throw new Error('Invalid MCP cursor');
  cursors.add(cursor);
 }
 throw new Error('MCP page limit exceeded');
}
