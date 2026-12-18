'use client'
import { useEffect, useState } from 'react'
import AppShell from '@/components/AppShell'
import { API_URL, api, getToken, getUser } from '@/lib/api'
import { Copy, KeyRound, Plug, Trash2 } from 'lucide-react'

type Key = { id: string; name: string; created_at: string; last_used: string | null; revoked: number }

export default function ConexaoIa() {
  const [keys, setKeys] = useState<Key[]>([])
  const [secret, setSecret] = useState('')
  const [name, setName] = useState('Claude')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [admin, setAdmin] = useState(false)
  const [copied, setCopied] = useState('')
  const endpoint = API_URL.replace(/\/$/, '') + '/mcp'

  const load = async () => {
    try {
      const r = await api('/mcp-keys', {}, getToken()!)
      setKeys(r.keys || [])
    } catch (e: any) { setError(e.message) }
  }

  useEffect(() => {
    const allowed = getUser()?.role === 'admin'
    setAdmin(allowed)
    if (allowed) load()
  }, [])

  const create = async () => {
    if (busy || !name.trim()) return
    setBusy(true); setError('')
    try {
      const r = await api('/mcp-keys', { method: 'POST', body: JSON.stringify({ name: name.trim() }) }, getToken()!)
      setSecret(r.key)
      load()
    } catch (e: any) { setError(e.message) } finally { setBusy(false) }
  }

  const revoke = async (k: Key) => {
    if (!confirm('Revogar ' + k.name + '?')) return
    try {
      await api('/mcp-keys/' + k.id, { method: 'DELETE' }, getToken()!)
      setSecret('')
      load()
    } catch (e: any) { setError(e.message) }
  }

  const copy = async (v: string, label: string) => {
    try {
      await navigator.clipboard.writeText(v)
      setCopied(label)
      setTimeout(() => setCopied(''), 1500)
    } catch { setError('Não foi possível copiar automaticamente. Selecione o texto.') }
  }

  return (
    <AppShell title="Conexão IA">
      <div className="max-w-xl mx-auto space-y-4">
        {!admin ? (
          <div className="card p-6">Somente administradores podem criar conexões de IA.</div>
        ) : (
          <>
            <div className="card p-6 space-y-4">
              <h2 className="font-bold text-xl flex items-center gap-2"><Plug size={20} /> Conectar IA</h2>
              {error && <div role="alert" className="text-red-600 text-sm">{error}</div>}
              <div className="flex gap-2 items-end">
                <label className="flex-1">
                  <span className="label">Nome da conexão</span>
                  <input className="input" value={name} maxLength={80} onChange={e => setName(e.target.value)} placeholder="Claude" />
                </label>
                <button className="btn btn-primary" disabled={busy || !name.trim()} onClick={create}>
                  <KeyRound size={15} /> {busy ? 'Gerando...' : 'Gerar chave'}
                </button>
              </div>
              {secret && (
                <div className="rounded-lg border border-border bg-bg-2 p-4 space-y-2">
                  <p className="text-sm font-semibold">Chave criada — copie agora, ela não aparece de novo:</p>
                  <div className="flex gap-2">
                    <input readOnly className="input flex-1 font-mono text-xs" value={secret} onFocus={e => e.currentTarget.select()} />
                    <button className="btn btn-primary" onClick={() => copy(secret, 'key')}>
                      <Copy size={15} /> {copied === 'key' ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                  <div className="flex gap-2 items-center text-xs text-text-dim">
                    <span className="shrink-0">Endereço:</span>
                    <code className="truncate flex-1">{endpoint}</code>
                    <button className="btn btn-ghost btn-sm" onClick={() => copy(endpoint, 'url')}>
                      <Copy size={13} /> {copied === 'url' ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                </div>
              )}
            </div>
            {keys.length > 0 && (
              <div className="card p-4">
                <h3 className="text-xs font-bold uppercase tracking-wide text-text-dim mb-2">Conexões</h3>
                {keys.map(k => (
                  <div key={k.id} className="flex items-center justify-between py-2 text-sm border-b border-border last:border-0">
                    <span>{k.name}</span>
                    {!k.revoked && (
                      <button className="btn btn-ghost btn-sm text-red-600" onClick={() => revoke(k)}>
                        <Trash2 size={13} /> Revogar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  )
}
