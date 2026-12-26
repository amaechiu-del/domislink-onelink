// Plans only: a trusted sandbox executor must enforce filesystem and resource isolation.
const formats=Object.freeze({audio:{tool:'ffmpeg',from:['wav','mp3','ogg'],to:['wav','mp3','ogg']},image:{tool:'imagemagick',from:['png','jpg','webp'],to:['png','jpg','webp']},document:{tool:'pandoc',from:['md','txt'],to:['docx','html']},ocr:{tool:'tesseract',from:['png','jpg'],to:['txt']}});
export function mediaPlan({kind,from,to}={}){
 if(!Object.hasOwn(formats,kind))throw new Error('Unsupported operation');
 const f=formats[kind];
 if(!f.from.includes(from)||!f.to.includes(to))throw new Error('Unsupported format');
 const input='input.'+from,output='output.'+to;
 const args=kind==='audio'?['-nostdin','-n','-i',input,'-vn',output]:kind==='image'?[input,'-strip',output]:kind==='document'?['--sandbox','-f',from==='md'?'markdown':'plain','-t',to,'-o',output,input]:[input,'output','-l','eng'];
 return {tool:f.tool,args,input,output,requiresSandbox:true,networkAllowed:false,automaticSpend:0};
}
