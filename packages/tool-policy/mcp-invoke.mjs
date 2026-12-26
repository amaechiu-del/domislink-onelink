// Internal server-side adapter. Identity, grants and client must originate from trusted configuration.
export async function invokeMcp({client,serverId,subject,toolName,input,grants=[],validateInput}={}){
 if(typeof subject!=='string'||!subject||typeof serverId!=='string'||!serverId||typeof toolName!=='string'||!Array.isArray(grants))throw new Error('Invalid invocation');
 const grant=grants.find(g=>g.subject===subject&&g.serverId===serverId&&g.toolName===toolName&&g.enabled===true&&g.zeroCostVerified===true&&g.readOnly===true&&Number.isFinite(g.expiresAt)&&g.expiresAt>Date.now());
 if(!grant)throw new Error('Invocation denied');
 if(!input||typeof input!=='object'||Array.isArray(input)||JSON.stringify(input).length>16384)throw new Error('Invalid input');
 if(typeof validateInput!=='function'||validateInput(toolName,input)!==true)throw new Error('Input validation failed');
 if(typeof client?.callTool!=='function')throw new Error('Trusted transport required');
 // Transport must enforce server binding, timeout and response limits.
 return await client.callTool({name:toolName,arguments:input});
}
