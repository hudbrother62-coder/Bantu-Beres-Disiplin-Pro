'use client';

type LetterAsset={data:Uint8Array;url:string;width:number;height:number};
type LetterAssets={logo?:LetterAsset;signature?:LetterAsset;stamp?:LetterAsset;warnings?:string[]};
const clean=(v:any)=>String(v??'').trim();
const dateOnly=(v:any)=>new Date(v).toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'});
export function studentLetterModel(args:any){
 const {school={},settings={},student={},history=[],title='',number='',meetingDate,extra}=args;
 const isHistory=title.includes('RIWAYAT');
 return {
  formal:settings.layout!=='minimal',
  schoolName:clean(school.name||'NAMA SEKOLAH').toUpperCase(),
  address:[school.address||'Alamat sekolah',school.city,school.province].filter(Boolean).join(', ')+(school.postal_code?' '+school.postal_code:''),
  contacts:[settings.show_npsn!==false&&school.npsn?'NPSN '+school.npsn:'',settings.show_phone!==false&&school.phone?'Telp. '+school.phone:'',settings.show_email!==false&&school.email_contact?school.email_contact:'',settings.show_website&&school.website?school.website:''].filter(Boolean).join(' · '),
  title,number,
  intro:isHistory?['Berikut adalah ringkasan riwayat kedisiplinan peserta didik:']:['Yth. Bapak/Ibu Orang Tua/Wali Peserta Didik','di Tempat','Dengan hormat,','Sehubungan dengan proses pembinaan dan pemantauan kedisiplinan peserta didik, sekolah menyampaikan informasi mengenai:'],
  identity:[['Nama',student.name||'-'],['NIS',student.nis||'-'],['Kelas',student.class_name||'-'],['Orang Tua/Wali',student.parent_name||'-']],
  scores:[['Pelanggaran',String(args.violation??0)+' poin'],['Prestasi',String(args.achievement??0)+' poin'],['Poin Bersih',String(args.score??0)+' poin']],
  special:title.includes('PANGGILAN')?'Dimohon kehadiran Bapak/Ibu pada '+(meetingDate?new Date(meetingDate).toLocaleString('id-ID'):'waktu yang akan disepakati bersama sekolah')+' untuk koordinasi tindak lanjut pembinaan.':title.includes('PEMBINAAN')?'Surat ini menjadi bagian dari dokumentasi pembinaan peserta didik dan digunakan sebagai bahan tindak lanjut bersama sekolah dan orang tua/wali.':'',
  extra:clean(extra),history:history.map((x:any)=>[new Date(x.occurred_at).toLocaleDateString('id-ID'),clean(x.item_name_snapshot)||'-',(x.type==='violation'?'+':'-')+String(x.points_snapshot??0)]),
  closing:isHistory?'':'Demikian surat ini disampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami mengucapkan terima kasih.',
  date:(settings.letter_city||school.city||'................')+', '+dateOnly(new Date()),signer:settings.signer_title||'Kepala Sekolah',principal:school.principal_name||'Nama Kepala Sekolah',nip:school.principal_nip?'NIP. '+school.principal_nip:''
 };
}
async function downloadAssetBlob(src:string,schoolId:string):Promise<Blob>{
 try{
  const response=await fetch(src,{cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('HTTP '+response.status);
  return await response.blob();
 }catch(firstError){
  // Use the authenticated storage client only for an asset belonging to this school.
  const {sb}=await import('./client');
  const url=new URL(src,window.location.href);
  const base=new URL(sb.storage.from('school-assets').getPublicUrl('placeholder').data.publicUrl);
  const prefix=base.pathname.slice(0,-'placeholder'.length);
  if(url.origin!==base.origin||!url.pathname.startsWith(prefix))throw firstError;
  const path=decodeURIComponent(url.pathname.slice(prefix.length));
  if(!schoolId||!path.startsWith(schoolId+'/reports/')||!/^[-a-zA-Z0-9_]+\/reports\/(logo|signature|stamp)\.[a-zA-Z0-9]+$/.test(path))throw firstError;
  const {data,error}=await sb.storage.from('school-assets').download(path);
  if(error||!data)throw firstError;
  return data;
 }
}
async function decodeAsset(blob:Blob):Promise<{source:CanvasImageSource;width:number;height:number;dispose:()=>void}>{
 if(typeof createImageBitmap==='function'){
  try{
   const bitmap=await createImageBitmap(blob);
   return {source:bitmap,width:bitmap.width,height:bitmap.height,dispose:()=>bitmap.close()};
  }catch{/* Older browsers and some image encodings require an HTML image decoder. */}
 }
 const url=URL.createObjectURL(blob);
 try{
  const img=await new Promise<HTMLImageElement>((resolve,reject)=>{
   const image=new Image();
   const timer=setTimeout(()=>{image.src='';reject(Error('Image decode timeout'))},8000);
   image.onload=()=>{clearTimeout(timer);resolve(image)};
   image.onerror=()=>{clearTimeout(timer);reject(Error('Image decode failed'))};
   image.src=url;
  });
  return {source:img,width:img.naturalWidth,height:img.naturalHeight,dispose:()=>URL.revokeObjectURL(url)};
 }catch(error){URL.revokeObjectURL(url);throw error}
}
async function loadAsset(src:string|undefined,label:string,schoolId:string):Promise<LetterAsset|undefined>{
 if(!src)return undefined;
 try{
  const blob=await downloadAssetBlob(src,schoolId);
  const decoded=await decodeAsset(blob);
  try{
   if(!decoded.width||!decoded.height)throw Error('Invalid image dimensions');
   const scale=Math.min(1,600/Math.max(decoded.width,decoded.height));
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(decoded.width*scale));canvas.height=Math.max(1,Math.round(decoded.height*scale));
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas tidak tersedia');
   ctx.drawImage(decoded.source,0,0,canvas.width,canvas.height);
   const url=canvas.toDataURL('image/png');
   return {url,data:Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0)),width:canvas.width,height:canvas.height};
  }finally{decoded.dispose()}
 }catch{throw new Error(label+' gagal dimuat. Periksa gambar di Template Laporan lalu coba unduh kembali.')}
}
export async function loadStudentLetterAssets(args:any,loader:typeof loadAsset=loadAsset):Promise<LetterAssets>{
 const s=args.school||{},o=args.settings||{},id=String(s.id||'');
 const [logo,signature,stamp]=await Promise.allSettled([loader(s.logo_url,'Logo sekolah',id),o.show_signature!==false?loader(s.signature_url,'Tanda tangan',id):Promise.resolve(undefined),o.show_stamp?loader(s.stamp_url,'Stempel',id):Promise.resolve(undefined)]);
 if(logo.status==='rejected')throw logo.reason;
 const warnings:string[]=[];
 if(signature.status==='rejected')warnings.push('Tanda tangan');
 if(stamp.status==='rejected')warnings.push('Stempel');
 return {logo:logo.value,signature:signature.status==='fulfilled'?signature.value:undefined,stamp:stamp.status==='fulfilled'?stamp.value:undefined,warnings};
}
function fit(a:LetterAsset,w:number,h:number){const k=Math.min(w/a.width,h/a.height);return {width:Math.max(1,Math.round(a.width*k)),height:Math.max(1,Math.round(a.height*k))}}
export async function buildStudentDocx(args:any,assets:LetterAssets){
 const {Document,Paragraph,TextRun,Table,TableRow,TableCell,WidthType,AlignmentType,BorderStyle,ImageRun,VerticalAlign,TableLayoutType,UnderlineType}=await import('docx');
 const m=studentLetterModel(args),W=9360;
 const nil={style:BorderStyle.NIL,size:0,color:'FFFFFF'},line={style:BorderStyle.SINGLE,size:4,color:'AAAAAA'};
 const noBorders={top:nil,bottom:nil,left:nil,right:nil,insideHorizontal:nil,insideVertical:nil};
 const p=(value:any,o:any={})=>new Paragraph({alignment:o.align||AlignmentType.LEFT,spacing:{before:o.before||0,after:o.after??110,line:300},keepNext:o.keepNext,keepLines:true,border:o.border,children:[new TextRun({text:String(value??''),font:o.font||'Times New Roman',size:o.size||23,bold:!!o.bold,underline:o.underline?{type:UnderlineType.SINGLE}:undefined})]});
 const center=(v:any,o:any={})=>p(v,{...o,align:AlignmentType.CENTER});
 const image=(a:LetterAsset,w:number,h:number)=>new ImageRun({type:'png',data:a.data,transformation:fit(a,w,h)});
 const cell=(children:any[],width:number,borders:any=noBorders)=>new TableCell({width:{size:width,type:WidthType.DXA},borders,verticalAlign:VerticalAlign.CENTER,children});
 const table=(rows:any[],widths:number[],borders:any=noBorders)=>new Table({width:{size:W,type:WidthType.DXA},columnWidths:widths,layout:TableLayoutType.FIXED,borders,rows});
 const row=(children:any[])=>new TableRow({children,cantSplit:true});
 const head=table([row([
  cell([new Paragraph({children:assets.logo?[image(assets.logo,72,72)]:[]})],1080),
  cell([center(m.schoolName,{font:'Arial',bold:true,size:32,after:40}),center(m.address,{size:19,after:35}),center(m.contacts,{size:18,after:30})],7200),
  cell([p('',{after:0})],1080)
 ])],[1080,7200,1080]);
 const rule=p('',{after:240,before:70,size:4,border:{bottom:{style:m.formal?BorderStyle.DOUBLE:BorderStyle.SINGLE,size:m.formal?12:4,color:'111111',space:1}}});
 const identity=table(m.identity.map(([label,value])=>row([cell([p(label,{after:35})],2350),cell([p(': '+value,{after:35})],7010)])),[2350,7010]);
 const scoreBorder={top:line,bottom:line,left:line,right:line};
 const scores=table([row(m.scores.map(([label,value],i)=>cell([center(label,{font:'Arial',size:18,after:35,before:80}),center(value,{font:'Arial',size:22,bold:true,after:90})],3120,scoreBorder)))],[3120,3120,3120]);
 const children:any[]=[head,rule,center(m.title,{size:25,bold:true,underline:true,after:30,keepNext:true}),center('Nomor: '+m.number,{size:21,after:250}),...m.intro.map(x=>p(x,{align:AlignmentType.JUSTIFIED,after:125})),identity,p('',{size:4,after:75}),scores,p('',{size:4,after:75})];
 for(const x of [m.special,m.extra].filter(Boolean))for(const s of x.split('\n'))children.push(p(s,{align:AlignmentType.JUSTIFIED}));
 if(m.history.length){
  const widths=[2100,5500,1760];
  const historyCell=(v:any,i:number,bold=false)=>cell([p(v,{size:19,bold,after:55,before:45,align:i===2?AlignmentType.CENTER:AlignmentType.LEFT})],widths[i],scoreBorder);
  children.push(p('Riwayat Terkait',{bold:true,keepNext:true,before:80,after:50}),table([new TableRow({tableHeader:true,cantSplit:true,children:['Tanggal','Catatan','Poin'].map((v,i)=>historyCell(v,i,true))}),...m.history.map((r:any[])=>row(r.map((v,i)=>historyCell(v,i))))],widths,scoreBorder));
 }
 if(m.closing)children.push(p(m.closing,{align:AlignmentType.JUSTIFIED,before:90}));
 const signImages=[assets.stamp,assets.signature].filter((x):x is LetterAsset=>!!x).map(a=>image(a,100,66));
 const signBlock=[p(m.date,{after:30}),p(m.signer,{bold:true,after:20}),new Paragraph({spacing:{after:60},children:signImages.length?signImages:[new TextRun({text:' ',size:100})]}),p(m.principal,{bold:true,underline:true,after:20}),...(m.nip?[p(m.nip,{size:19,after:0})]:[])];
 children.push(p('',{size:4,after:180}),table([row([cell([p('')],5760),cell(signBlock,3600)])],[5760,3600]));
 return new Document({sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:700,right:1273,bottom:850,left:1273}}},children}]});
}
export async function buildStudentPdf(args:any,assets:LetterAssets){
 const [{jsPDF},{autoTable}]=await Promise.all([import('jspdf'),import('jspdf-autotable')]);
 const m=studentLetterModel(args),doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4'}),W=210,L=22,R=188,C=166,limit=279;
 let y=13;
 const font=(size=11,style='normal',family='times')=>{doc.setFont(family,style);doc.setFontSize(size);doc.setTextColor(17)};
 const page=(height:number)=>{if(y+height>limit){doc.addPage();y=18}};
 const paragraph=(v:string)=>{font();const lines=doc.splitTextToSize(v,C);for(const line of lines){page(5);doc.text(line,L,y);y+=5}y+=2.4};
 const center=(v:string,size:number,style='normal',width=C,family='times')=>{font(size,style,family);const lines=doc.splitTextToSize(v,width);for(const line of lines){doc.text(line,W/2,y,{align:'center'});y+=size*.43}return lines};
 const addImage=(a:LetterAsset,x:number,top:number,w:number,h:number)=>{const k=Math.min(w/a.width,h/a.height),aw=a.width*k,ah=a.height*k;doc.addImage(a.url,'PNG',x+(w-aw)/2,top+(h-ah)/2,aw,ah)};
 if(assets.logo)addImage(assets.logo,L,11,19,19);
 y=16;center(m.schoolName,15,'bold',126,'helvetica');center(m.address,9,'normal',126);if(m.contacts)center(m.contacts,8.5,'normal',126);
 y=Math.max(y+2,34);doc.setDrawColor(17);doc.setLineWidth(m.formal?.8:.3);doc.line(L,y,R,y);if(m.formal){doc.setLineWidth(.25);doc.line(L,y+1.4,R,y+1.4)}y+=9;
 font(12,'bold');const titleLines=center(m.title,12,'bold');font(12,'bold');doc.setLineWidth(.25);const last=titleLines[titleLines.length-1];const tw=doc.getTextWidth(last);doc.line(W/2-tw/2,y-12*.43+1,W/2+tw/2,y-12*.43+1);center('Nomor: '+m.number,10);y+=7;
 for(const x of m.intro)paragraph(x);
 font();for(const [label,value] of m.identity){const lines=doc.splitTextToSize(': '+value,C-43);page(lines.length*5+2);doc.text(label,L+1,y);doc.text(lines,L+43,y);y+=lines.length*5+1}y+=3;
 page(22);const gap=2,w=(C-2*gap)/3;for(let i=0;i<3;i++){const x=L+i*(w+gap);doc.setDrawColor(207);doc.setLineWidth(.3);doc.rect(x,y,w,19);font(9,'normal','helvetica');doc.text(m.scores[i][0],x+w/2,y+6,{align:'center'});font(11,'bold','helvetica');doc.text(m.scores[i][1],x+w/2,y+13,{align:'center'})}y+=25;
 for(const x of [m.special,m.extra].filter(Boolean))paragraph(x);
 if(m.history.length){page(15);font(11,'bold');doc.text('Riwayat Terkait',L,y);autoTable(doc,{startY:y+3,theme:'grid',styles:{font:'times',fontSize:9.5,cellPadding:2,textColor:17,lineColor:119,lineWidth:.15,overflow:'linebreak'},headStyles:{fillColor:[248,248,248],textColor:17,fontStyle:'bold'},head:[['Tanggal','Catatan','Poin']],body:m.history,margin:{left:L,right:W-R,top:18,bottom:18}});y=(doc as any).lastAutoTable.finalY+8}
 if(m.closing)paragraph(m.closing);
 y+=5;page(52);const sx=R-61;font();doc.text(m.date,sx,y);font(11,'bold');doc.text(m.signer,sx,y+5);
 if(assets.stamp)addImage(assets.stamp,sx+14,y+7,22,23);if(assets.signature)addImage(assets.signature,sx,y+7,32,23);
 y+=35;const names=doc.splitTextToSize(m.principal,61);font(11,'bold');doc.text(names,sx,y);const width=doc.getTextWidth(names[names.length-1]);doc.setDrawColor(17);doc.setLineWidth(.2);doc.line(sx,y+(names.length-1)*4.5+1,sx+width,y+(names.length-1)*4.5+1);if(m.nip){font(9);doc.text(m.nip,sx,y+names.length*5)}
 return doc;
}
