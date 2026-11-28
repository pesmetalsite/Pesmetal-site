'use client'
import { useEffect, useState } from 'react'
import AppShell from '@/components/AppShell'
import { api, getToken } from '@/lib/api'

interface Attribution {
  origin: 'ad_referral' | 'message_tag'
  account_id: string | null
  reference_id: string
  conversations: number
  leads: number
  won: number
  quotes: number
  accepted: number
}

interface Report {
  data: Attribution[]
  summary: { conversations: number; attributed: number }
}

const ACCOUNTS = [
  { id: '1106023905351040', name: 'Pes Metal 2026' },
  { id: '818488398991846', name: 'PES metal caldeiraria' },
]
const SOCIO = 'https://socio-app-production-762c.up.railway.app'

export default function MarketingPage() {
  const [report, setReport] = useState<Report | null>(null)
  const [days, setDays] = useState(30)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [account, setAccount] = useState(ACCOUNTS[0].id)
  const [campaign, setCampaign] = useState('')
  const [copyStatus, setCopyStatus] = useState('')
  const validCampaign = /^\d{6,30}$/.test(campaign.trim())
  const message = validCampaign ? `Olá! Gostaria de falar com a Pesmetal. PESMETA-${account}-${campaign.trim()}` : ''
  const whatsappLink = message ? `https://wa.me/5515981732994?text=${encodeURIComponent(message)}` : ''

  useEffect(() => {
    const request = new AbortController()
    setLoading(true)
    setError(false)
    api(`/dashboard/whatsapp-attribution?days=${days}`, { signal: request.signal }, getToken() || undefined)
      .then(data => { if (!request.signal.aborted) setReport(data) })
      .catch(() => { if (!request.signal.aborted) setError(true) })
      .finally(() => { if (!request.signal.aborted) setLoading(false) })
    return () => request.abort()
  }, [days, attempt])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(whatsappLink)
      setCopyStatus('Link copiado.')
    } catch {
      setCopyStatus('Não foi possível copiar. Selecione o link abaixo.')
    }
  }

  return (
    <AppShell title="Marketing & Rastreamento">
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-2 text-lg font-semibold">Meta Ads</h2>
          <p className="mb-4">Use a seção Meta Ads do Sócio para conectar a conta no Windows, analisar campanhas e acessar as operações habilitadas.</p>
          <ul className="mb-4 grid gap-2">{ACCOUNTS.map(item => (
            <li key={item.id}>
              <a href={`https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${item.id}`} target="_blank" rel="noopener noreferrer">{item.name} · final {item.id.slice(-4)}</a>
            </li>
          ))}</ul>
          <a className="btn btn-primary" href={SOCIO} target="_blank" rel="noopener noreferrer">Abrir Meta Ads no Sócio</a>
        </section>
        <section className="card">
          <h2 className="mb-2 text-lg font-semibold">Link de campanha para WhatsApp</h2>
          <p className="mb-3">Use um link por campanha em páginas e botões. O CRM atribui a conversa quando a pessoa envia a mensagem com o código sugerido.</p>
          <label className="label" htmlFor="ad-account-id">Conta de anúncios</label>
          <select className="input mb-3" id="ad-account-id" value={account} onChange={event => { setAccount(event.target.value); setCopyStatus('') }}>
            {ACCOUNTS.map(item => <option key={item.id} value={item.id}>{item.name} · final {item.id.slice(-4)}</option>)}
          </select>
          <label className="label" htmlFor="campaign-id">ID da campanha no Meta Ads</label>
          <input id="campaign-id" className="input" inputMode="numeric" maxLength={30} value={campaign}
            onChange={event => { setCampaign(event.target.value); setCopyStatus('') }} />
          {whatsappLink && (
            <div className="mt-3 grid gap-2">
              <input aria-label="Link gerado para WhatsApp" className="input" readOnly value={whatsappLink} onFocus={event => event.currentTarget.select()} />
              <button type="button" className="btn btn-primary" onClick={copyLink}>Copiar link</button>
              <span role="status">{copyStatus}</span>
            </div>
          )}
        </section>
      </div>

      <section className="card mt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Resultados no WhatsApp</h2>
          <select aria-label="Período de atribuição" className="input" value={days} onChange={event => setDays(Number(event.target.value))}>
            <option value={7}>Últimos 7 dias</option>
            <option value={30}>Últimos 30 dias</option>
            <option value={90}>Últimos 90 dias</option>
          </select>
        </div>
        {loading ? <p role="status">Carregando resultados…</p> : error ? (
          <div role="alert">
            <p>Não foi possível carregar os resultados.</p>
            <button type="button" className="btn btn-primary" onClick={() => setAttempt(value => value + 1)}>Tentar novamente</button>
          </div>
        ) : report && (
          <>
            <p className="mb-3">{report.summary.conversations} conversas com mensagens recebidas · {report.summary.attributed} atribuídas · {report.summary.conversations - report.summary.attributed} sem origem identificada</p>
            {[...ACCOUNTS, { id: null, name: 'Conta ainda não identificada' }].map(item => {
              const rows = report.data.filter(row => row.account_id === item.id)
              if (!item.id && !rows.length) return null
              return (
                <section className="mb-5" key={item.id || 'unmapped'}>
                  <h3 className="mb-2 font-semibold">{item.name}</h3>
                  {rows.length ? (
                    <div className="overflow-x-auto">
                      <table className="table">
                        <thead><tr><th>Origem</th><th>Referência</th><th>Conversas</th><th>Leads</th><th>Orçamentos</th><th>Aceitos</th><th>Fechados</th></tr></thead>
                        <tbody>{rows.map(row => (
                          <tr key={row.origin + row.reference_id}>
                            <td>{row.origin === 'ad_referral' ? 'Referência de anúncio' : 'Link identificado'}</td>
                            <td>{row.reference_id === 'unknown' ? 'ID indisponível' : row.reference_id}</td>
                            <td>{row.conversations}</td><td>{row.leads}</td><td>{row.quotes}</td><td>{row.accepted}</td><td>{row.won}</td>
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                  ) : <p>Nenhuma conversa atribuída no período.</p>}
                </section>
              )
            })}
          </>
        )}
      </section>
    </AppShell>
  )
}
