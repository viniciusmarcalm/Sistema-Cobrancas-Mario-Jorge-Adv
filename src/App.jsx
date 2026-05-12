import { useState, useEffect, useCallback } from 'react';
import Login, { AUTH_KEY } from './components/Login';
import UploadArea from './components/UploadArea';
import Dashboard from './components/Dashboard';
import { parseExcelFile } from './utils/excelParser';
import {
  saveCobrancas,
  listUploads,
  loadCobrancasByUpload,
  loadLatestUpload,
  dbRowToAppRow,
} from './lib/cobrancasService';

export default function App() {
  const [isAuth,        setIsAuth]        = useState(() => localStorage.getItem(AUTH_KEY) === '1');
  const [rows,          setRows]          = useState(null);
  const [fileName,      setFileName]      = useState('');
  const [loading,       setLoading]       = useState(false);
  const [error,         setError]         = useState(null);
  const [saveStatus,    setSaveStatus]    = useState('idle');
  const [uploads,       setUploads]       = useState([]);
  const [loadingUpload, setLoadingUpload] = useState(null);

  // Ao autenticar: carrega histórico e último upload automaticamente
  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const [uploadList, latest] = await Promise.all([
        listUploads(),
        loadLatestUpload(),
      ]);
      setUploads(uploadList ?? []);
      if (latest) {
        setRows(latest.rows.map(dbRowToAppRow));
        setFileName(latest.upload.nome_arquivo);
      }
    } catch {
      // sem dados salvos — mostra tela de upload normalmente
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuth) bootstrap();
  }, [isAuth, bootstrap]);

  // Upload de nova planilha
  const handleFile = useCallback(async (file) => {
    setLoading(true);
    setError(null);
    setSaveStatus('idle');
    try {
      const { rows: parsed } = await parseExcelFile(file);
      setRows(parsed);
      setFileName(file.name);

      // Salva no Supabase em background
      setSaveStatus('saving');
      saveCobrancas(file.name, parsed)
        .then(async () => {
          setSaveStatus('saved');
          const ul = await listUploads();
          setUploads(ul ?? []);
        })
        .catch(() => setSaveStatus('error'));
    } catch (err) {
      setError(err.message || 'Erro ao processar a planilha.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Carregar upload do histórico
  const handleLoadUpload = useCallback(async (upload) => {
    setLoadingUpload(upload.id);
    try {
      const dbRows = await loadCobrancasByUpload(upload.id);
      setRows(dbRows.map(dbRowToAppRow));
      setFileName(upload.nome_arquivo);
    } catch (err) {
      setError(err.message || 'Erro ao carregar planilha.');
    } finally {
      setLoadingUpload(null);
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem(AUTH_KEY);
    setIsAuth(false);
    setRows(null);
    setFileName('');
    setError(null);
    setSaveStatus('idle');
    setUploads([]);
  };

  const handleReset = () => {
    setRows(null);
    setFileName('');
    setError(null);
    setSaveStatus('idle');
  };

  if (!isAuth) {
    return <Login onLogin={() => setIsAuth(true)} />;
  }

  if (rows) {
    return (
      <Dashboard
        rows={rows}
        fileName={fileName}
        saveStatus={saveStatus}
        onReset={handleReset}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <UploadArea
      onFile={handleFile}
      loading={loading}
      error={error}
      uploads={uploads}
      loadingUpload={loadingUpload}
      onLoadUpload={handleLoadUpload}
      onLogout={handleLogout}
    />
  );
}
