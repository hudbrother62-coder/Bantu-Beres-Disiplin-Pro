'use client';

function clean(v:any){return String(v??'').replace(/\s+/g,' ').trim()}
function filename(v:any){return clean(v||'laporan').replace(/[\\/:*?"<>|]+/g,'-').replace(/\s+/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'').slice(0,100)||'laporan'}
function dateOnly(v:any){try{return new Intl.DateTimeFormat('id-ID',{day:'2-digit',month:'long',year:'numeric'}).format(new Date(v))}catch{return clean(v)||'-'}}
function dateTime(v:any){try{return new Intl.DateTimeFormat('id-ID',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(v))}catch{return clean(v)||'-'}}
function saveBlob(blob:Blob,name:string){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1800)}

async function trendPng(trend:any[]){
 if(typeof document==='undefined'||!trend?.length)return null;
 const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=330;
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 const W=canvas.width,H=canvas.height,L=72,R=28,T=35,B=58;
 ctx.fillStyle='#ffffff';ctx.fillRect(0,0,W,H);
 const vals=trend.map((x:any)=>Number(x.count||0));const max=Math.max(1,...vals);
 ctx.strokeStyle='#e5e7eb';ctx.lineWidth=1;ctx.fillStyle='#6b7280';ctx.font='20px Arial';ctx.textAlign='right';
 for(let i=0;i<=4;i++){const v=max*i/4;const y=H-B-(H-T-B)*(i/4);ctx.beginPath();ctx.moveTo(L,y);ctx.lineTo(W-R,y);ctx.stroke();ctx.fillText(String(Math.round(v)),L-12,y+6)}
 ctx.strokeStyle='#6d5bd0';ctx.lineWidth=5;ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
 trend.forEach((d:any,i:number)=>{const x=trend.length<=1?(L+W-R)/2:L+i*(W-L-R)/(trend.length-1);const y=H-B-(Number(d.count||0)/max)*(H-T-B);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)});
 ctx.stroke();
 ctx.fillStyle='#6d5bd0';
 trend.forEach((d:any,i:number)=>{const x=trend.length<=1?(L+W-R)/2:L+i*(W-L-R)/(trend.length-1);const y=H-B-(Number(d.count||0)/max)*(H-T-B);ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill()});
 ctx.fillStyle='#374151';ctx.font='19px Arial';ctx.textAlign='center';const step=Math.max(1,Math.ceil(trend.length/7));
 trend.forEach((d:any,i:number)=>{if(i%step===0||i===trend.length-1){const x=trend.length<=1?(L+W-R)/2:L+i*(W-L-R)/(trend.length-1);ctx.fillText(clean(d.label||''),x,H-20)}});
 ctx.fillStyle='#111827';ctx.font='bold 22px Arial';ctx.textAlign='left';ctx.fillText('Kurva Tren Jumlah Pelanggaran',L,25);
 const raw=canvas.toDataURL('image/png').split(',')[1];const bin=atob(raw);const out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out;
}

export async function exportRecapDocx(args:any){
 const {Document,Packer,Paragraph,TextRun,Table,TableRow,TableCell,WidthType,AlignmentType,PageOrientation,BorderStyle,ShadingType,ImageRun}=await import('docx');
 const {school,start,end,filtersText,summaryRows,timeline,metrics,trend}=args;
 const border={style:BorderStyle.SINGLE,size:1,color:'999999'};
 const borders={top:border,bottom:border,left:border,right:border};
 const p=(text:any,opts:any={})=>new Paragraph({alignment:opts.align||AlignmentType.LEFT,spacing:{after:opts.after??70},children:[new TextRun({text:clean(text)||'-',bold:!!opts.bold,size:opts.size||18,font:'Arial'})]});
 const cell=(text:any,opts:any={})=>new TableCell({borders,shading:opts.header?{type:ShadingType.CLEAR,fill:'EDEAF7'}:undefined,children:[p(text,{bold:opts.bold||opts.header,align:opts.align,size:opts.size||15,after:0})]});
 const headerRow=(labels:string[])=>new TableRow({tableHeader:true,children:labels.map(x=>cell(x,{header:true,align:AlignmentType.CENTER}))});
 const rowsA=(summaryRows||[]).map((r:any,i:number)=>new TableRow({children:[
  cell(i+1,{align:AlignmentType.CENTER}),
  cell((r.name||'-')+' | NIS '+(r.nis||'-')+(r.record_count>1?' | Rekap '+r.record_count+' record':'')),
  cell(r.class_name||'-'),
  cell(r.violation_list||'-'),
  cell(r.violations||0,{align:AlignmentType.CENTER}),
  cell(r.violation_points||0,{align:AlignmentType.CENTER,bold:true}),
  cell(String(r.coaching||0)+(r.open_coaching?' | '+r.open_coaching+' aktif':'')),
  cell(r.follow_up||'Belum dicatat')
 ]}));
 const rowsB=(timeline||[]).map((r:any)=>new TableRow({children:[
  cell(dateTime(r.date)),cell(r.student),cell(r.class_name||'-'),cell(r.type),cell(r.title),cell(r.detail),cell(r.status),cell(r.recorder||'-')
 ]}));
 const summaryTable=new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:[
  new TableRow({children:[cell('Siswa tercatat',{header:true}),cell('Catatan kejadian',{header:true}),cell('Pembinaan',{header:true}),cell('Pembinaan aktif',{header:true}),cell('Poin pelanggaran',{header:true}),cell('Poin prestasi',{header:true}),cell('Tindak lanjut aktif',{header:true})]}),
  new TableRow({children:[cell(metrics.studentCount,{align:AlignmentType.CENTER,bold:true}),cell(metrics.incidentCount,{align:AlignmentType.CENTER,bold:true}),cell(metrics.coachingCount,{align:AlignmentType.CENTER,bold:true}),cell(metrics.coachingOpen,{align:AlignmentType.CENTER,bold:true}),cell(metrics.violationPoints,{align:AlignmentType.CENTER,bold:true}),cell(metrics.achievementPoints,{align:AlignmentType.CENTER,bold:true}),cell(metrics.pendingActions,{align:AlignmentType.CENTER,bold:true})]})
 ]});
 const tableA=new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:[headerRow(['No','Nama Siswa / NIS','Kelas','Data Pelanggaran','Jml','Total Poin','Pembinaan','Perlakuan / Tindak Lanjut']),...rowsA]});
 const tableB=new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:[headerRow(['Tanggal','Siswa','Kelas','Jenis','Catatan','Uraian / Hasil','Status / Poin','Pencatat']),...rowsB]});
 const noborder={style:BorderStyle.NIL,size:0,color:'FFFFFF'};
 const noBorders={top:noborder,bottom:noborder,left:noborder,right:noborder,insideHorizontal:noborder,insideVertical:noborder};
 const signature=new Table({width:{size:100,type:WidthType.PERCENTAGE},borders:noBorders,rows:[new TableRow({children:[
  new TableCell({borders:noBorders,children:[p('Disusun oleh,',{align:AlignmentType.CENTER}),p('BK / Kesiswaan',{align:AlignmentType.CENTER,bold:true}),p('\n\n'+clean(school?.discipline_lead||'........................'),{align:AlignmentType.CENTER,bold:true})]}),
  new TableCell({borders:noBorders,children:[p('Mengetahui,',{align:AlignmentType.CENTER}),p('Kepala Sekolah',{align:AlignmentType.CENTER,bold:true}),p('\n\n'+clean(school?.principal_name||'........................'),{align:AlignmentType.CENTER,bold:true})]})
 ]})]});
 const children:any[]=[
  p(clean(school?.name||'NAMA SEKOLAH').toUpperCase(),{bold:true,size:28,align:AlignmentType.CENTER,after:20}),
  p(['NPSN '+clean(school?.npsn||'-'),clean(school?.address),clean(school?.city)].filter(Boolean).join(' · '),{size:17,align:AlignmentType.CENTER,after:110}),
  p('LAPORAN REKAP PEMBINAAN DAN CATATAN KEJADIAN SISWA',{bold:true,size:24,align:AlignmentType.CENTER,after:25}),
  p('Periode '+dateOnly(start)+' s.d. '+dateOnly(end),{size:18,align:AlignmentType.CENTER,after:20}),
  p(filtersText,{size:16,align:AlignmentType.CENTER,after:130}),
  summaryTable
 ];
 const chart=await trendPng(trend||[]);
 if(chart){children.push(p('Kurva Tren Pelanggaran',{bold:true,size:20,after:50}),new Paragraph({alignment:AlignmentType.CENTER,spacing:{after:120},children:[new ImageRun({data:chart,transformation:{width:680,height:187},type:'png'})]}))}
 children.push(
  p('A. Rekapitulasi Per Siswa',{bold:true,size:20,after:70}),
  tableA,
  p('B. Rincian Kejadian dan Pembinaan',{bold:true,size:20,after:70}),
  tableB,
  p('Catatan: pengelompokan pada laporan hanya memengaruhi tampilan. Data siswa, pelanggaran, poin, pembinaan, dan tindak lanjut asli tidak diubah.',{size:16,after:120}),
  signature
 );
 const doc=new Document({sections:[{properties:{page:{size:{orientation:PageOrientation.LANDSCAPE},margin:{top:650,right:650,bottom:650,left:650}}},children}]});
 const blob=await Packer.toBlob(doc);
 saveBlob(blob,filename('Rekap Disiplin '+(school?.name||'Sekolah')+' '+start+' '+end)+'.docx');
}

function drawPdfTrend(doc:any,trend:any[],x:number,y:number,w:number,h:number){
 if(!trend?.length)return y;
 const vals=trend.map((d:any)=>Number(d.count||0));const max=Math.max(1,...vals);
 doc.setFont('helvetica','bold');doc.setFontSize(8.5);doc.setTextColor(30);doc.text('Kurva Tren Jumlah Pelanggaran',x,y);
 const top=y+5,left=x+10,right=x+w-4,bottom=y+h-10;
 doc.setDrawColor(225);doc.setLineWidth(.2);
 for(let i=0;i<=4;i++){const yy=bottom-(bottom-top)*(i/4);doc.line(left,yy,right,yy);doc.setFont('helvetica','normal');doc.setFontSize(6);doc.setTextColor(100);doc.text(String(Math.round(max*i/4)),left-2,yy+1.5,{align:'right'})}
 doc.setDrawColor(95,79,191);doc.setLineWidth(.8);
 let prev:any=null;
 trend.forEach((d:any,i:number)=>{const xx=trend.length<=1?(left+right)/2:left+i*(right-left)/(trend.length-1);const yy=bottom-(Number(d.count||0)/max)*(bottom-top);if(prev)doc.line(prev.x,prev.y,xx,yy);doc.setFillColor(95,79,191);doc.circle(xx,yy,1.2,'F');prev={x:xx,y:yy}});
 const step=Math.max(1,Math.ceil(trend.length/7));doc.setFontSize(5.5);doc.setTextColor(90);
 trend.forEach((d:any,i:number)=>{if(i%step===0||i===trend.length-1){const xx=trend.length<=1?(left+right)/2:left+i*(right-left)/(trend.length-1);doc.text(clean(d.label||''),xx,bottom+5,{align:'center'})}});
 return y+h;
}

export async function exportRecapPdf(args:any){
 const [{jsPDF},{autoTable}]=await Promise.all([import('jspdf'),import('jspdf-autotable')]);
 const {school,start,end,filtersText,summaryRows,timeline,metrics,trend}=args;
 const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
 const W=doc.internal.pageSize.getWidth(),margin=10;
 const drawHeader=(pageNo:number)=>{
  doc.setTextColor(25,25,25);doc.setFont('helvetica','bold');doc.setFontSize(11.5);
  doc.text(clean(school?.name||'NAMA SEKOLAH').toUpperCase(),W/2,9,{align:'center'});
  doc.setFont('helvetica','normal');doc.setFontSize(7);
  doc.text(['NPSN '+clean(school?.npsn||'-'),clean(school?.address),clean(school?.city)].filter(Boolean).join(' · '),W/2,13,{align:'center'});
  doc.setDrawColor(30);doc.line(margin,16,W-margin,16);
  doc.setFontSize(6.5);doc.setTextColor(90);doc.text('Halaman '+pageNo,W-margin,202,{align:'right'});
 };
 drawHeader(1);
 doc.setTextColor(20);doc.setFont('helvetica','bold');doc.setFontSize(10.5);
 doc.text('LAPORAN REKAP PEMBINAAN DAN CATATAN KEJADIAN SISWA',W/2,22,{align:'center'});
 doc.setFont('helvetica','normal');doc.setFontSize(7);
 doc.text('Periode '+dateOnly(start)+' s.d. '+dateOnly(end),W/2,26,{align:'center'});
 doc.text(filtersText,W/2,30,{align:'center',maxWidth:W-25});
 autoTable(doc,{startY:35,theme:'grid',styles:{fontSize:6.5,halign:'center',cellPadding:1.7,textColor:20},headStyles:{fillColor:[235,232,247],textColor:30,fontStyle:'bold'},head:[['Siswa','Kejadian','Pembinaan','Pembinaan Aktif','Poin Pelanggaran','Poin Prestasi','Tindak Lanjut']],body:[[metrics.studentCount,metrics.incidentCount,metrics.coachingCount,metrics.coachingOpen,metrics.violationPoints,metrics.achievementPoints,metrics.pendingActions]],margin:{left:margin,right:margin}});
 let y=(doc as any).lastAutoTable.finalY+5;
 if(trend?.length)y=drawPdfTrend(doc,trend,margin,y,W-margin*2,48)+3;
 doc.setFont('helvetica','bold');doc.setFontSize(8.5);doc.setTextColor(20);doc.text('A. Rekapitulasi Per Siswa',margin,y);
 autoTable(doc,{startY:y+3,theme:'grid',styles:{fontSize:5.8,cellPadding:1.25,overflow:'linebreak',valign:'top'},headStyles:{fillColor:[235,232,247],textColor:25,fontStyle:'bold'},columnStyles:{0:{cellWidth:8},1:{cellWidth:34},2:{cellWidth:18},3:{cellWidth:70},4:{cellWidth:11},5:{cellWidth:15},6:{cellWidth:22},7:{cellWidth:78}},head:[['No','Nama Siswa / NIS','Kelas','Data Pelanggaran','Jml','Total Poin','Pembinaan','Perlakuan / Tindak Lanjut']],body:(summaryRows||[]).map((r:any,i:number)=>[i+1,(r.name||'-')+'\nNIS '+(r.nis||'-')+(r.record_count>1?'\nRekap '+r.record_count+' record':''),r.class_name||'-',r.violation_list||'-',r.violations||0,r.violation_points||0,String(r.coaching||0)+(r.open_coaching?' · '+r.open_coaching+' aktif':''),r.follow_up||'Belum dicatat']),margin:{left:margin,right:margin},didDrawPage:()=>drawHeader(doc.getNumberOfPages())});
 y=(doc as any).lastAutoTable.finalY+6;
 if(y>180){doc.addPage();drawHeader(doc.getNumberOfPages());y=22}
 doc.setFont('helvetica','bold');doc.setFontSize(8.5);doc.text('B. Rincian Kejadian dan Pembinaan',margin,y);
 autoTable(doc,{startY:y+3,theme:'grid',styles:{fontSize:5.8,cellPadding:1.25,overflow:'linebreak',valign:'top'},headStyles:{fillColor:[235,232,247],textColor:25,fontStyle:'bold'},columnStyles:{0:{cellWidth:23},1:{cellWidth:31},2:{cellWidth:18},3:{cellWidth:20},4:{cellWidth:33},5:{cellWidth:72},6:{cellWidth:22},7:{cellWidth:28}},head:[['Tanggal','Siswa','Kelas','Jenis','Catatan','Uraian / Hasil','Status / Poin','Pencatat']],body:(timeline||[]).map((r:any)=>[dateTime(r.date),r.student,r.class_name||'-',r.type,r.title,r.detail,r.status,r.recorder||'-']),margin:{left:margin,right:margin},didDrawPage:()=>drawHeader(doc.getNumberOfPages())});
 y=(doc as any).lastAutoTable.finalY+6;
 if(y>176){doc.addPage();drawHeader(doc.getNumberOfPages());y=25}
 doc.setFont('helvetica','normal');doc.setFontSize(6.5);doc.setTextColor(80);
 doc.text('Catatan: pengelompokan pada laporan hanya memengaruhi tampilan. Data sumber tidak diubah.',margin,y);
 y+=11;doc.setTextColor(30);doc.setFontSize(7.5);
 doc.text('Disusun oleh,',55,y,{align:'center'});doc.text('Mengetahui,',W-55,y,{align:'center'});
 doc.setFont('helvetica','bold');doc.text('BK / Kesiswaan',55,y+4,{align:'center'});doc.text('Kepala Sekolah',W-55,y+4,{align:'center'});
 doc.text(clean(school?.discipline_lead||'........................'),55,y+19,{align:'center'});
 doc.text(clean(school?.principal_name||'........................'),W-55,y+19,{align:'center'});
 doc.save(filename('Rekap Disiplin '+(school?.name||'Sekolah')+' '+start+' '+end)+'.pdf');
}

export async function exportStudentDocx(args:any){
 const [{Packer},{buildStudentDocx,loadStudentLetterAssets}]=await Promise.all([import('docx'),import('./student-letter-export')]);
 const assets=await loadStudentLetterAssets(args);
 const doc=await buildStudentDocx(args,assets);
 saveBlob(await Packer.toBlob(doc),filename(args.title+' '+args.student?.name+' '+args.number)+'.docx');
 return assets.warnings||[];
}
export async function exportStudentPdf(args:any){
 const {buildStudentPdf,loadStudentLetterAssets}=await import('./student-letter-export');
 const assets=await loadStudentLetterAssets(args);
 const doc=await buildStudentPdf(args,assets);
 doc.save(filename(args.title+' '+args.student?.name+' '+args.number)+'.pdf');
 return assets.warnings||[];
}
