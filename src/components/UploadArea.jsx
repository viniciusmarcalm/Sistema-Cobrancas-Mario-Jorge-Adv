import { useRef, useState } from 'react';
import { Upload, FileSpreadsheet, AlertCircle, LogOut, History, FolderOpen, Loader2 } from 'lucide-react';

export default function UploadArea({ onFile, loading, error, uploads = [], loadingUpload, onLoadUpload, onLogout }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = (file) => {
    if (!file) return;
    if (!file.name.match(/\.xlsx?$/i)) {
      alert('Por favor, selecione um arquivo .xlsx ou .xls');
      return;
    }
    onFile(file);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    handleFile(file);
  };

  const fmtDate = (iso) => new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-6">
      {onLogout && (
        <button
          onClick={onLogout}
          className="fixed top-4 right-4 flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sair
        </button>
      )}

      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-600 mb-4 shadow-lg shadow-blue-900/40">
            <FileSpreadsheet className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-extrabold text-white mb-2 tracking-tight">
            Double<span className="text-blue-400">Check</span> de Cobranças
          </h1>
          <p className="text-blue-200 text-base">Painel Analítico de Cobranças</p>
        </div>

        {/* Drop zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => !loading && inputRef.current?.click()}
          className={`
            relative border-2 border-dashed rounded-2xl p-12 text-center transition-all
            ${loading ? 'cursor-default' : 'cursor-pointer'}
            ${dragging
              ? 'border-blue-400 bg-blue-500/10'
              : 'border-blue-700/60 bg-white/5 hover:border-blue-500 hover:bg-blue-500/5'}
          `}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(e) => handleFile(e.target.files[0])}
          />

          {loading ? (
            <div className="flex flex-col items-center gap-4">
              <div className="w-12 h-12 rounded-full border-4 border-blue-500 border-t-transparent animate-spin" />
              <p className="text-blue-200 text-base font-medium">Processando planilha…</p>
            </div>
          ) : (
            <>
              <Upload className="w-12 h-12 text-blue-400 mx-auto mb-4" />
              <p className="text-white text-lg font-semibold mb-1">
                Arraste a planilha aqui ou clique para selecionar
              </p>
              <p className="text-blue-300 text-sm">Suporta arquivos .xlsx e .xls</p>
            </>
          )}
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-3 bg-red-500/10 border border-red-500/30 rounded-xl p-4">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <p className="text-red-300 text-sm">{error}</p>
          </div>
        )}

        {/* Histórico de uploads */}
        {uploads.length > 0 && (
          <div className="mt-6">
            <div className="flex items-center gap-2 mb-3">
              <History className="w-4 h-4 text-slate-400" />
              <p className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Planilhas anteriores</p>
            </div>
            <div className="space-y-2">
              {uploads.slice(0, 5).map(u => (
                <div
                  key={u.id}
                  className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl px-4 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileSpreadsheet className="w-4 h-4 text-blue-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{u.nome_arquivo}</p>
                      <p className="text-xs text-slate-500">
                        {u.total_linhas.toLocaleString('pt-BR')} registros · {fmtDate(u.criado_em)}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => onLoadUpload(u)}
                    disabled={loadingUpload === u.id}
                    className="ml-3 flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:text-blue-200 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {loadingUpload === u.id
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : <FolderOpen className="w-3.5 h-3.5" />
                    }
                    {loadingUpload === u.id ? 'Carregando…' : 'Carregar'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Info cards */}
        <div className="grid grid-cols-3 gap-4 mt-8">
          {[
            { label: 'Diagnóstico Geral', desc: 'KPIs de inadimplência e aging list' },
            { label: 'Análise Temporal', desc: 'Evolução por competência com filtros' },
            { label: 'Ranking de Cobrança', desc: 'Priorização automática por score' },
          ].map((item) => (
            <div key={item.label} className="bg-white/5 border border-white/10 rounded-xl p-4">
              <p className="text-white text-sm font-semibold mb-1">{item.label}</p>
              <p className="text-blue-300 text-xs">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
