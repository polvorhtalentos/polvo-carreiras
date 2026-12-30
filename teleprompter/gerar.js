// Gera o vídeo do teleprompter de um motion. Precisa de playwright e ffmpeg.
// Uso: node gerar.js roteiros/NOME.json           -> videos/NOME.mp4
//      node gerar.js roteiros/NOME.json 0,13,40   -> só fotos desses segundos, pra conferir
// Roteiro: {id, titulo, duracao, falas:[{t: início em segundos, d: duração, texto}]}
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{spawn,execFileSync}=require('child_process');
const FPS=30,PARTES=4,r=JSON.parse(fs.readFileSync(process.argv[2])),fotos=process.argv[3],dir=path.join(__dirname,'videos');fs.mkdirSync(dir,{recursive:true});
(async()=>{const b=await chromium.launch(),abrir=async()=>{const g=await b.newPage({viewport:{width:1200,height:800}});await g.goto('file://'+path.join(__dirname,'prompter.html'));await g.evaluate("document.fonts.load('600 40px Montserrat','Aã')");return[g,await g.evaluate(r=>preparar(r),r)]};
if(fotos){const[g]=await abrir();for(const t of fotos.split(',')){await g.evaluate(`render(${t})`);await g.screenshot({path:`quadro-${t}.png`})}return b.close()}
const ps=await Promise.all([...Array(PARTES)].map(async(_,k)=>{const[g,D]=await abrir(),N=Math.round(D*FPS),f=path.join(dir,`.${r.id}-${k}.mp4`);
 const v=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-c:v','mjpeg','-framerate',FPS,'-i','-','-vf','scale=in_range=full:out_range=tv,format=yuv420p','-c:v','libx264','-crf','23','-preset','veryfast','-threads','1',f],{stdio:['pipe','inherit','inherit']});
 for(let n=Math.floor(N*k/PARTES);n<Math.floor(N*(k+1)/PARTES);n++){await g.evaluate(`render(${n/FPS})`);if(!v.stdin.write(await g.screenshot({type:'jpeg',quality:92})))await new Promise(r=>v.stdin.once('drain',r))}
 v.stdin.end();await new Promise(r=>v.on('close',r));return f}));
await b.close();const l=path.join(dir,'.lista');fs.writeFileSync(l,ps.map(p=>`file '${p}'`).join('\n'));
execFileSync('ffmpeg',['-y','-v','error','-f','concat','-safe','0','-i',l,'-c','copy','-an','-movflags','+faststart',path.join(dir,r.id+'.mp4')]);[...ps,l].forEach(f=>fs.unlinkSync(f))})()
