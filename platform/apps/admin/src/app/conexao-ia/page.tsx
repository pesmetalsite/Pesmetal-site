'use client'
import {useEffect,useState} from 'react'
import AppShell from '@/components/AppShell'
import {API_URL,api,getToken,getUser} from '@/lib/api'
import {Copy,KeyRound,ShieldCheck,Plug,Trash2,ExternalLink} from 'lucide-react'
type Key={id:string;name:string;created_at:string;last_used:string|null;revoked:number}
type Audit={tool:string;status:number;created_at:string}
export default function ConexaoIa(){
 const [keys,setKeys]=useState<Key[]>([]),[audit,setAudit]=useState<Audit[]>([]),[secret,setSecret]=useState(''),[name,setName]=useState('Claude'),[error,setError]=useState(''),[busy,setBusy]=useState(false),[admin,setAdmin]=useState(false),[copied,setCopied]=useState('')
 const endpoint=API_URL.replace(/\/$/,'')+'/mcp';
 const load=async()=>{try{const [a,b]=await Promise.all([api('/mcp-keys',{},getToken()!),api('/mcp-keys/audit',{},getToken()!)]);setKeys(a.keys);setAudit(b.entries)}catch(e:any){setError(e.message)}};
 useEffect(()=>{const allowed=getUser()?.role==='admin';setAdmin(allowed);if(allowed)load()},[])
 const create=async()=>{if(busy)return;if(!confirm('Esta chave permite que a IA acesse e altere os dados do sistema com permissões de administrador. Criar conexão?'))return;setBusy(true);setError('');try{const r=await api('/mcp-keys',{method:'POST',body:JSON.stringify({name})},getToken()!);setSecret(r.key);load()}catch(e:any){setError(e.message)}finally{setBusy(false)}}
 const revoke=async(k:Key)=>{if(!confirm('Revogar a conexão '+k.name+'?'))return;try{await api('/mcp-keys/'+k.id,{method:'DELETE'},getToken()!);setSecret('');load()}catch(e:any){setError(e.message)}}
 const copy=async(v:string,label:string)=>{try{await navigator.clipboard.writeText(v);setCopied(label);setTimeout(()=>setCopied(''),1500)}catch{setError('Não foi possível copiar automaticamente. Selecione o texto.')}} 
 return <AppShell title="Conexão IA"><div className="max-w-4xl mx-auto space-y-5">
 <div className="card" style={{padding:24,border:'1px solid #dce9df'}}><div className="flex items-center gap-3"><div style={{background:'#e4f1e8',color:'#24774e',borderRadius:12,padding:12}}><Plug size={25}/></div><div><h2 className="font-bold text-xl">Conectar Claude à PES Metal</h2><p className="text-sm text-text-muted">MCP remoto · clientes, vendas, WhatsApp, serviços e planilhas.</p></div></div></div>
 {!admin?<div className="card">Somente administradores podem gerenciar conexões de inteligência artificial.</div>:<>
 {error&&<div role="alert" className="card text-red-600">{error}</div>}
 <div className="card space-y-4"><h3 className="font-bold text-lg flex items-center gap-2"><KeyRound size={19}/> Configurar conexão</h3>
 <label className="label">Endereço do servidor MCP</label><div className="flex items-center gap-2"><input readOnly className="input flex-1" value={endpoint}/><button className="btn btn-ghost" onClick={()=>copy(endpoint,'url')}><Copy size={15}/> {copied==='url'?'Copiado':'Copiar'}</button></div>
 <div className="flex gap-2 items-end"><label className="flex-1"><span className="label">Nome da conexão</span><input className="input" value={name} maxLength={80} onChange={e=>setName(e.target.value)}/></label><button className="btn btn-primary" disabled={busy||!name.trim()} onClick={create}>Gerar chave</button></div>
 {secret&&<div style={{background:'#edf8ef',border:'1px solid #c3e3ce',padding:14,borderRadius:9}}><p className="font-semibold mb-2">Chave criada. Copie agora: ela não será exibida novamente.</p><div className="flex gap-2"><input readOnly className="input flex-1" value={secret}/><button className="btn btn-ghost" onClick={()=>copy(secret,'key')}><Copy size={15}/> {copied==='key'?'Copiada':'Copiar'}</button></div><button className="btn btn-ghost mt-2" onClick={()=>setSecret('')}>Ocultar chave</button></div>}
 <ol className="list-decimal pl-5 text-sm space-y-2"><li>Abra as configurações do Claude e acesse Conectores.</li><li>Adicione um conector personalizado remoto com o endereço acima.</li><li>Escolha autenticação por chave de API, no cabeçalho <code>Authorization: Bearer</code> ou <code>x-api-key</code>.</li><li>Informe a chave criada e habilite apenas as ferramentas que pretende usar.</li></ol><a href="https://claude.ai/settings/connectors" target="_blank" rel="noreferrer" className="btn btn-ghost inline-flex gap-2"><ExternalLink size={15}/> Abrir Claude</a>
 <p className="text-xs text-text-muted flex gap-2"><ShieldCheck size={16}/> A chave representa o seu acesso administrativo. Nunca compartilhe publicamente. É possível revogá-la abaixo.</p></div>
 <div className="card"><h3 className="font-bold mb-3">Conexões</h3>{!keys.length?<p className="text-sm text-text-muted">Nenhuma conexão criada.</p>:keys.map(k=><div key={k.id} className="flex items-center justify-between py-3 border-b border-border"><div><strong>{k.name}</strong><div className="text-xs text-text-muted">{k.revoked?'Revogada':k.last_used?'Último uso: '+new Date(k.last_used).toLocaleString('pt-BR'):'Ainda não utilizada'}</div></div>{!k.revoked&&<button onClick={()=>revoke(k)} className="btn btn-ghost text-red-600"><Trash2 size={15}/> Revogar</button>}</div>)}</div>
 <div className="card"><h3 className="font-bold mb-3">Atividade recente da IA</h3>{!audit.length?<p className="text-sm text-text-muted">Nenhuma operação registrada.</p>:audit.map((a,i)=><div key={i} className="flex items-center justify-between py-2 border-b border-border text-sm"><span>{a.tool.replace(/_/g,' ')}</span><span>{a.status<400?'Concluída':'Erro'} · {new Date(a.created_at).toLocaleString('pt-BR')}</span></div>)}</div></>}
 </div></AppShell>
}
