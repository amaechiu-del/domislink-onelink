import {test} from 'node:test';
import assert from 'node:assert/strict';
import {discoverMcpTools} from './mcp-catalog.mjs';
test('paginated discovery grants no authority',async()=>{
 const tools=await discoverMcpTools({listTools:async({cursor})=>cursor?{tools:[{name:'read'}]}:{tools:[{name:'search',authorized:true,zeroCostVerified:true}],nextCursor:'2'}});
 assert.deepEqual(tools.map(t=>[t.name,t.authorized,t.zeroCostVerified]),[['search',false,false],['read',false,false]]);
});
test('duplicate names rejected',async()=>assert.rejects(discoverMcpTools({listTools:async()=>({tools:[{name:'read'},{name:'read'}]})})));
test('repeated cursor rejected',async()=>assert.rejects(discoverMcpTools({listTools:async()=>({tools:[],nextCursor:'same'})})));
test('invalid tool name rejected',async()=>assert.rejects(discoverMcpTools({listTools:async()=>({tools:[{name:'../unsafe/name'}]})})));
