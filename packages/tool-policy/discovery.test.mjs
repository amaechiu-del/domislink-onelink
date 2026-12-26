import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {discover} from './discovery.mjs';
test('empty paths do not search current directory',async()=>assert.deepEqual(await discover({directories:['','.','relative']}),[]));
test('discovery never runs executable or grants authority',async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'onelink-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=path.join(dir,process.platform==='win32'?'git.exe':'git');
 await writeFile(file,'not a real executable');await chmod(file,0o755);
 const found=await discover({directories:[dir]});
 assert.deepEqual(found,[{id:'git',executable:file,availability:'file_detected',zeroCostVerified:false,authorized:false}]);
});
