import {Book,Sheet,Cell,key,emptySheet,calculate,parseCell,colIndex} from './spreadsheet'
const hex=(v:any)=>typeof v==='string'&&/^[\da-f]{8}$/i.test(v)?'#'+v.slice(-6):undefined;
export async function importWorkbook(file:File):Promise<{name:string;sheets:Sheet[]}>{
 if(file.size>8*1024*1024)throw Error('Arquivo maior que 8 MB.');
 const name=file.name.replace(/\.[^.]+$/,'').slice(0,120);
 if(/\.csv$/i.test(file.name)){
  const str=(await file.text()).replace(/^\uFEFF/,'');const sep=str.split(/\r?\n/)[0].includes(';')?';':',';
  let quoted=false,field='',row:Cell[]=[],rows:Cell[][]=[];
  const finish=()=>{row.push(parseCell(field));field=''};
  for(let i=0;i<str.length;i++){const ch=str[i];if(ch==='"'){if(quoted&&str[i+1]==='"'){field+='"';i++}else quoted=!quoted}else if(!quoted&&ch===sep)finish();else if(!quoted&&(ch==='\n'||ch==='\r')){if(ch==='\r'&&str[i+1]==='\n')i++;finish();rows.push(row);row=[]}else field+=ch}
  if(quoted)throw Error('CSV inválido: aspas abertas');if(field||row.length){finish();rows.push(row)}
  if(rows.length>5000||rows.some(r=>r.length>100))throw Error('Limite de 5.000 linhas e 100 colunas por aba.');
  return {name,sheets:[{...emptySheet('Importado'),rows:rows.length?rows:[[]]}]}
 }
 if(!/\.xlsx$/i.test(file.name))throw Error('Importe arquivos .xlsx ou .csv.');
 const Excel=await import('exceljs');const wb=new Excel.Workbook();await wb.xlsx.load(await file.arrayBuffer());
 if(wb.worksheets.length>30)throw Error('Limite de 30 abas.');
 const sheets=wb.worksheets.map(ws=>{
  if(ws.rowCount>5000||ws.columnCount>100)throw Error('Limite de 5.000 linhas e 100 colunas por aba.');
  const s:Sheet={name:ws.name,rows:Array.from({length:ws.rowCount},()=>[]),formats:{},widths:[],dropdowns:{},frozenRows:Math.min(3,Number((ws.views?.[0] as any)?.ySplit)||0)};
  ws.columns.forEach((col,i)=>{s.widths[i]=Math.max(40,Math.min(1000,Math.round((col.width||12)*7)))});
  ws.eachRow({includeEmpty:true},(row,ri)=>row.eachCell({includeEmpty:true},(cell,ci)=>{
   const v:any=cell.value;const r=ri-1,c=ci-1;const f:any={};
   s.rows[r][c]=v==null?null:typeof v==='number'||typeof v==='string'||typeof v==='boolean'?v:v instanceof Date?v.toISOString().slice(0,10):v.formula?'='+v.formula:v.richText?v.richText.map((t:any)=>t.text).join(''):v.text||String(v.result??'');
   const bg=hex((cell.fill as any)?.fgColor?.argb),color=hex(cell.font?.color?.argb);if(bg)f.bg=bg;if(color)f.color=color;if(cell.font?.bold)f.bold=true;
   const a=cell.alignment?.horizontal;if(a==='left'||a==='right'||a==='center')f.align=a;
   if(/R\$|BRL|\$/.test(cell.numFmt||''))f.num='currency';else if((cell.numFmt||'').includes('%'))f.num='percent';
   if(Object.keys(f).length)s.formats[key(r,c)]=f;
   const dv=cell.dataValidation;if(dv?.type==='list'&&typeof dv.formulae?.[0]==='string'&&dv.formulae[0].startsWith('"'))s.dropdowns[key(r,c)]=dv.formulae[0].slice(1,-1).split(',').slice(0,50);
  }));
  // ExcelJS does not visit cells that contain only validation rules.
  const validations=(ws as any).dataValidations?.model||{};
  for(const [address,rule] of Object.entries(validations) as [string,any][]){
   const raw=rule?.formulae?.[0];if(rule?.type!=='list'||typeof raw!=='string'||!raw.startsWith('"'))continue;
   const opts=raw.slice(1,-1).split(',').slice(0,50);
   const m=address.replace(/\$/g,'').match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/i);
   if(!m)continue;
   const r0=Number(m[2])-1,c0=colIndex(m[1]),r1=Math.min(4999,Number(m[4]||m[2])-1),c1=Math.min(99,colIndex(m[3]||m[1]));
   if((r1-r0+1)*(c1-c0+1)>20000)continue;
   for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){s.dropdowns[key(r,c)]=opts;while(s.rows.length<=r)s.rows.push([]);while(s.rows[r].length<=c)s.rows[r].push(null)}
  }
  return s
 });
 if(!sheets.length)throw Error('Nenhuma aba encontrada.');
 return {name,sheets};
}
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export async function exportXlsx(book:Book){
 const Excel=await import('exceljs'),wb=new Excel.Workbook();
 for(const s of book.sheets){const ws=wb.addWorksheet(s.name,{views:[{state:s.frozenRows?'frozen':'normal',ySplit:s.frozenRows}]});
  s.widths.forEach((w,i)=>{ws.getColumn(i+1).width=w/7});
  s.rows.forEach((row,r)=>row.forEach((v,c)=>{
   const cell=ws.getCell(r+1,c+1),f=s.formats[key(r,c)];
   if(typeof v==='string'&&v.startsWith('=')){const result=calculate(s,r,c);cell.value={formula:v.slice(1),result:typeof result==='number'?result:undefined}}else cell.value=v;
   if(f?.bg)cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF'+f.bg.slice(1)}};
   if(f?.bold||f?.color)cell.font={bold:f.bold,color:f.color?{argb:'FF'+f.color.slice(1)}:undefined};
   if(f?.align)cell.alignment={horizontal:f.align};
   if(f?.num==='currency')cell.numFmt='"R$" #,##0.00';if(f?.num==='percent')cell.numFmt='0.00%';if(f?.num==='date')cell.numFmt='dd/mm/yyyy';
   const opts=s.dropdowns[key(r,c)]||s.dropdowns['col:'+c];if(opts&&r>=s.frozenRows&&opts.join(',').length<250&&!opts.some(x=>/[",]/.test(x)))cell.dataValidation={type:'list',allowBlank:true,formulae:['"'+opts.join(',')+'"'],showErrorMessage:true};
  }));
 }
 const buffer=await wb.xlsx.writeBuffer();download(new Blob([new Uint8Array(buffer as ArrayBuffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),book.name+'.xlsx')
}
export function exportCsv(book:Book,index:number){
 const s=book.sheets[index];const escape=(v:any)=>{let t=String(v??'');if(/^[=+\-@\t\r]/.test(t)&&typeof v==='string')t="'"+t;return '"'+t.replace(/"/g,'""')+'"'};
 const csv=s.rows.map((row,r)=>row.map((_,c)=>escape(calculate(s,r,c))).join(';')).join('\r\n');
 download(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}),book.name+' - '+s.name+'.csv');
}
