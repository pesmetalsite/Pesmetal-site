export type Cell=string|number|boolean|null
export type Format={bg?:string;color?:string;bold?:boolean;align?:'left'|'center'|'right';num?:'text'|'currency'|'date'|'number'|'percent'}
export type Sheet={name:string;rows:Cell[][];formats:Record<string,Format>;widths:number[];dropdowns:Record<string,string[]>;frozenRows:number}
export type Book={id:string;name:string;sheets:Sheet[];revision:number;updated_at:string}
export const columnName=(i:number):string=>{let s='';for(i++;i>0;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s}
export const colIndex=(s:string)=>s.toUpperCase().split('').reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1
export const key=(r:number,c:number)=>r+':'+c
export const emptySheet=(name='Planilha 1'):Sheet=>({name,rows:Array.from({length:25},()=>Array(12).fill(null)),formats:{},widths:[],dropdowns:{},frozenRows:0})
export const headers=['NOME','TELEFONE','DATA','MODELO','STATUS','ORÇAMENTO TOTAL','VALOR ABERTO','FEITO','PAGO','DESCRIÇÃO/COMENTÁRIOS']
export function template():Sheet{
 const s=emptySheet('Controle de serviços');s.rows[0]=headers;s.rows[1]=['MÊS'];s.widths=[160,140,120,145,130,145,145,90,90,490];s.frozenRows=2;
 for(let c=0;c<10;c++){s.formats[key(0,c)]={bg:'#15191b',color:'#ffffff',bold:true,align:'center'};s.formats[key(1,c)]={bg:'#41484b',color:'#ffffff',bold:true,align:'center'}}
 for(let r=2;r<25;r++){s.formats[key(r,0)]={bg:'#2be715',bold:true};for(const c of [5,6])s.formats[key(r,c)]={num:'currency',align:'right',bold:true};s.formats[key(r,1)]={num:'text'};s.formats[key(r,2)]={num:'date',align:'center'}}
 s.dropdowns={'col:4':['Orçamento','Em produção','Aguardando','Entregue','Cancelado'],'col:7':['SIM','NÃO'],'col:8':['OK','PENDENTE','PARCIAL']};return s
}
export function parseCell(s:string,format?:Format['num']):Cell{
 if(s==='')return null;if(s.startsWith('='))return s;if(format==='text')return s;
 if(format==='currency'||/^R\$\s*/.test(s)){const raw=s.replace(/^R\$\s*/,'').trim();const num=Number(raw.includes(',')?raw.replace(/\./g,'').replace(',','.'):raw);if(raw&&Number.isFinite(num))return num;}
 if(format==='percent'&&s.endsWith('%')){const num=Number(s.slice(0,-1).replace(',','.'));if(Number.isFinite(num))return num/100;}
 if(format==='date'&&/^\d{2}\/\d{2}\/\d{4}$/.test(s)){const [d,m,y]=s.split('/').map(Number);const date=new Date(Date.UTC(y,m-1,d));if(date.getUTCDate()===d&&date.getUTCMonth()===m-1)return (date.getTime()-Date.UTC(1899,11,30))/86400000;}
 if(/^-?\d+([.,]\d+)?$/.test(s)&&!/^0\d/.test(s)&&s.length<15){const n=Number(s.replace(',','.'));if(Number.isFinite(n))return n}
 return s
}
// Safe arithmetic parser; never evaluates JavaScript, external references, or macros.
export function calculate(s:Sheet,r:number,c:number,trail=new Set<string>()):Cell{
 const value=s.rows[r]?.[c]??null;if(typeof value!=='string'||!value.startsWith('='))return value;
 const id=key(r,c);if(trail.has(id)||trail.size>48)return '#CICLO!';const seen=new Set(trail);seen.add(id);
 const reference=(ref:string)=>{const m=ref.match(/^\$?([A-Z]+)\$?(\d+)$/i);if(!m)throw Error();const v=calculate(s,Number(m[2])-1,colIndex(m[1]),seen);if(typeof v==='string'&&v.startsWith('#'))throw Error(v);return typeof v==='number'?v:typeof v==='boolean'?Number(v):0}
 try{
  let expr=value.slice(1).toUpperCase().replace(/\s/g,'');
  expr=expr.replace(/\b(SUM|SOMA|AVERAGE|MÉDIA|MEDIA|MIN|MÍNIMO|MAX|MÁXIMO|COUNT|CONT.NÚM)\(([^()]*)\)/g,(_,fn:string,input:string)=>{
   const nums:number[]=[];for(const part of input.split(/[;,]/)){
    const range=part.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
    if(range){const a=Number(range[2])-1,b=Number(range[4])-1,x=colIndex(range[1]),y=colIndex(range[3]);if(Math.abs(b-a+1)*Math.abs(y-x+1)>10000||a>b||x>y)throw Error();for(let rr=a;rr<=b;rr++)for(let cc=x;cc<=y;cc++)nums.push(reference(columnName(cc)+(rr+1)))}
    else nums.push(/^[A-Z]+\d+$/.test(part)?reference(part):Number(part));
   }
   if(nums.some(n=>!Number.isFinite(n)))throw Error();
   const sum=nums.reduce((a,b)=>a+b,0);return String(/^(SUM|SOMA)$/.test(fn)?sum:/^(AVERAGE|MÉDIA|MEDIA)$/.test(fn)?sum/nums.length:/^(MIN|MÍNIMO)$/.test(fn)?Math.min(...nums):/^(MAX|MÁXIMO)$/.test(fn)?Math.max(...nums):nums.length)
  });
  expr=expr.replace(/\$?[A-Z]+\$?\d+/g,ref=>String(reference(ref)));
  const tokens=expr.match(/\d+(?:\.\d+)?(?:E[+-]?\d+)?|[+\-*/^()%]/g)||[];if(tokens.join('')!==expr||tokens.length>1000)throw Error();
  let i=0;
  const factor=():number=>{const t=tokens[i++];let n:number;if(t==='+')n=factor();else if(t==='-')n=-factor();else if(t==='('){n=add();if(tokens[i++]!==')')throw Error()}else{n=Number(t);if(!Number.isFinite(n))throw Error()}while(tokens[i]==='%'){i++;n/=100}if(tokens[i]==='^'){i++;n=Math.pow(n,factor())}return n}
  const mul=():number=>{let v=factor();while(tokens[i]==='*'||tokens[i]==='/'){const op=tokens[i++],x=factor();v=op==='*'?v*x:v/x}return v}
  const add=():number=>{let v=mul();while(tokens[i]==='+'||tokens[i]==='-'){const op=tokens[i++],x=mul();v=op==='+'?v+x:v-x}return v}
  const result=add();if(i!==tokens.length||!Number.isFinite(result))throw Error('#ERRO!');return result
 }catch(e:any){return e?.message==='#CICLO!'?'#CICLO!':'#ERRO!'}
}
export function displayCell(s:Sheet,r:number,c:number):string{
 const v=calculate(s,r,c);const f=s.formats[key(r,c)];if(v==null)return '';
 if(typeof v==='number'&&f?.num==='currency')return v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 if(typeof v==='number'&&f?.num==='percent')return v.toLocaleString('pt-BR',{style:'percent'});
 if(typeof v==='number'&&f?.num==='date')return new Date(Date.UTC(1899,11,30)+v*86400000).toLocaleDateString('pt-BR',{timeZone:'UTC'});
 if(typeof v==='number'&&f?.num==='number')return v.toLocaleString('pt-BR',{maximumFractionDigits:10});return String(v)
}
export const inputValue=(v:Cell|undefined)=>v==null?'':String(v);
