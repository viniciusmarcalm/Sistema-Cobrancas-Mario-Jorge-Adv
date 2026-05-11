import { RefreshCw, LogOut, AlertCircle, CheckCircle2, Clock, Database } from 'lucide-react';
import { WEBHOOK_URL } from '../lib/cobrancasService';

const fmtDate = (iso) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
};

export default function SyncHome({ syncing, syncResult, lastSyncLog, error, onSync, onLogout }) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Database className="w-6 h-6 text-blue-600" />
          <div>
            <h1 className="text-lg font-semibold text-slate-800">MJ — Análise de Cobranças</h1>
            <p className="text-xs text-slate-500">Integração Asaas</p>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-700 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sair
        </button>
      </header>

      {/* Main */}
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-lg space-y-6">

          {/* Card principal */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-6">
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center">
                <RefreshCw className={`w-8 h-8 text-blue-600 ${syncing ? 'animate-spin' : ''}`} />
              </div>
            </div>

            <div>
              <h2 className="text-xl font-bold text-slate-800 mb-2">
                {syncing ? 'Sincronizando dados…' : 'Nenhum dado sincronizado'}
              </h2>
              <p className="text-sm text-slate-500">
                {syncing
                  ? 'Buscando cobranças e clientes no Asaas. Isso pode levar alguns segundos.'
                  : 'Clique em Sincronizar para importar todos os dados do Asaas para o banco.'}
              </p>
            </div>

            <button
              onClick={onSync}
              disabled={syncing}
              className="w-full py-3 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Sincronizando…' : 'Sincronizar agora'}
            </button>
          </div>

          {/* Resultado do sync */}
          {syncResult && (
            <div className={`rounded-xl p-4 flex items-start gap-3 ${
              syncResult.ok
                ? 'bg-green-50 border border-green-200'
                : 'bg-red-50 border border-red-200'
            }`}>
              {syncResult.ok
                ? <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 shrink-0" />
                : <AlertCircle  className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />}
              <div>
                <p className={`text-sm font-semibold ${syncResult.ok ? 'text-green-800' : 'text-red-800'}`}>
                  {syncResult.ok
                    ? `Sync concluído — ${syncResult.total?.toLocaleString('pt-BR')} cobranças importadas`
                    : 'Erro no sync'}
                </p>
                {syncResult.error && (
                  <p className="text-xs text-red-600 mt-1">{syncResult.error}</p>
                )}
              </div>
            </div>
          )}

          {/* Erro geral */}
          {error && (
            <div className="rounded-xl p-4 bg-red-50 border border-red-200 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Último sync */}
          {lastSyncLog && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wide">
                <Clock className="w-3.5 h-3.5" />
                Último sync completo
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-slate-500">Iniciado em</span>
                  <p className="font-medium text-slate-800">{fmtDate(lastSyncLog.iniciado_em)}</p>
                </div>
                <div>
                  <span className="text-slate-500">Status</span>
                  <p className={`font-semibold ${lastSyncLog.status === 'ok' ? 'text-green-600' : 'text-red-600'}`}>
                    {lastSyncLog.status === 'ok' ? 'Sucesso' : 'Erro'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Registros</span>
                  <p className="font-medium text-slate-800">{lastSyncLog.total?.toLocaleString('pt-BR') ?? '—'}</p>
                </div>
                {lastSyncLog.detalhes && (
                  <div className="col-span-2">
                    <span className="text-slate-500">Detalhe</span>
                    <p className="text-xs text-red-600 mt-0.5">{lastSyncLog.detalhes}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* URL do Webhook */}
          <div className="bg-slate-100 rounded-xl p-4 space-y-1">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">URL do Webhook (Asaas)</p>
            <p className="text-xs font-mono text-slate-700 break-all select-all">{WEBHOOK_URL}</p>
            <p className="text-xs text-slate-400">Configure essa URL no painel Asaas → Configurações → Webhooks</p>
          </div>
        </div>
      </main>
    </div>
  );
}
