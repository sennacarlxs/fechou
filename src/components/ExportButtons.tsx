import { useState } from 'react';
import { Check, Copy, FileDown } from 'lucide-react';
import { buildMonthText, copyText, downloadMonthPdf, type ExportInput } from '../lib/export';
import { errorMessage } from '../lib/api';

export function ExportButtons({ input }: { input: ExportInput }) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const empty = input.transactions.length === 0;

  async function copy() {
    setError('');
    try {
      await copyText(buildMonthText(input));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function pdf() {
    setError('');
    setBusy(true);
    try {
      await downloadMonthPdf(input);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="btn-ghost" onClick={copy} disabled={empty}>
        {copied ? <Check size={16} className="text-ok" /> : <Copy size={16} />}
        {copied ? 'Copiado!' : 'Copiar'}
      </button>
      <button className="btn-ghost" onClick={pdf} disabled={empty || busy}>
        <FileDown size={16} />
        {busy ? 'Gerando…' : 'Baixar PDF'}
      </button>
      {error && <span role="alert" className="text-sm text-danger">{error}</span>}
    </div>
  );
}
