import { formatBRL, sumMoney } from './format';
import { monthLabelLong } from '../../shared/months';
import type { TransactionDTO } from '../../shared/types';

export interface ExportInput {
  month: string;
  /** Descrição do que está na tela: "Todos", "Eu", "Daniel · Pendentes"… */
  filterLabel: string;
  transactions: TransactionDTO[];
  /** Quanto cada pessoa deve (só para o dono). */
  owed: { name: string; amount: number }[];
}

const money = (n: number) => formatBRL(n).replace(/ /g, ' ');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function groupByCategory(list: TransactionDTO[]) {
  const map = new Map<string, TransactionDTO[]>();
  for (const t of list) map.set(t.categoryName, [...(map.get(t.categoryName) ?? []), t]);
  return [...map.entries()].map(([name, items]) => ({ name, items, total: sumMoney(items.map((i) => i.amount)) }));
}

function totals(list: TransactionDTO[]) {
  const total = sumMoney(list.map((t) => t.amount));
  const paid = sumMoney(list.filter((t) => t.paid).map((t) => t.amount));
  return { total, paid, pending: Math.round((total - paid) * 100) / 100 };
}

function detail(t: TransactionDTO) {
  if (t.kind === 'parcela') return `${t.installmentNumber}/${t.totalInstallments}`;
  if (t.kind === 'recorrente') return 'mensal';
  return '';
}

/** Texto simples, bom para colar no WhatsApp ou em anotações. */
export function buildMonthText({ month, filterLabel, transactions, owed }: ExportInput): string {
  const t = totals(transactions);
  const lines: string[] = [];
  lines.push(`Fechou · ${cap(monthLabelLong(month))}`);
  lines.push(`Mostrando: ${filterLabel}`);
  lines.push(`Fatura: fecha dia 04/${month.slice(5, 7)}, vence dia 11/${month.slice(5, 7)}`);
  lines.push('');
  lines.push(`Total: ${money(t.total)}`);
  lines.push(`Pago: ${money(t.paid)}`);
  lines.push(`Falta pagar: ${money(t.pending)}`);
  for (const o of owed) if (o.amount > 0) lines.push(`${o.name} deve: ${money(o.amount)}`);
  for (const g of groupByCategory(transactions)) {
    lines.push('');
    lines.push(`${g.name} — ${money(g.total)}`);
    for (const x of g.items) {
      const d = detail(x);
      lines.push(`${x.paid ? '✅' : '⬜'} ${x.description}${d ? ` (${d})` : ''} — ${money(x.amount)}`);
    }
  }
  return lines.join('\n');
}

export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    // Fallback para navegadores/contextos sem a API de clipboard.
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    if (!ok) throw new Error('Não foi possível copiar. Selecione e copie manualmente.');
  }
}

/** PDF do mês (fundo branco, pensado para imprimir ou enviar). Bibliotecas carregadas só ao clicar. */
export async function downloadMonthPdf({ month, filterLabel, transactions, owed }: ExportInput): Promise<void> {
  const [{ jsPDF }, autoTableModule] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const autoTable = autoTableModule.default;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 40;
  const pageW = doc.internal.pageSize.getWidth();
  const t = totals(transactions);
  const showPerson = new Set(transactions.map((x) => x.userId)).size > 1;
  const showOrigin = new Set(transactions.map((x) => x.paymentMethodId)).size > 1;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(120);
  doc.text('FECHOU', margin, 44);
  doc.setFontSize(22);
  doc.setTextColor(20);
  doc.text(cap(monthLabelLong(month)), margin, 70);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(110);
  doc.text(`Mostrando: ${filterLabel}   ·   Gerado em ${new Date().toLocaleDateString('pt-BR')}`, margin, 88);

  const summaryHead = ['Total', 'Pago', 'Falta pagar', ...owed.filter((o) => o.amount > 0).map((o) => `${o.name} deve`)];
  const summaryRow = [money(t.total), money(t.paid), money(t.pending), ...owed.filter((o) => o.amount > 0).map((o) => money(o.amount))];
  autoTable(doc, {
    startY: 104,
    head: [summaryHead],
    body: [summaryRow],
    theme: 'plain',
    margin: { left: margin, right: margin },
    styles: { fontSize: 13, cellPadding: { top: 4, bottom: 4, left: 0, right: 12 }, textColor: 20 },
    headStyles: { fontSize: 9, textColor: 120, fontStyle: 'normal' },
    bodyStyles: { fontStyle: 'bold' },
  });

  const head = ['Descrição', ...(showOrigin ? ['Origem'] : []), ...(showPerson ? ['Pessoa'] : []), 'Parcela', 'Situação', 'Valor'];
  const cols = head.length;
  const body: unknown[][] = [];
  for (const g of groupByCategory(transactions)) {
    body.push([
      { content: g.name, colSpan: cols - 1, styles: { fontStyle: 'bold', fillColor: [238, 238, 236], textColor: 20 } },
      { content: money(g.total), styles: { fontStyle: 'bold', fillColor: [238, 238, 236], textColor: 20, halign: 'right' } },
    ]);
    for (const x of g.items) {
      body.push([
        x.description,
        ...(showOrigin ? [x.paymentMethodName] : []),
        ...(showPerson ? [x.userName] : []),
        detail(x),
        x.paid ? 'Pago' : 'Pendente',
        { content: money(x.amount), styles: { halign: 'right' } },
      ]);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const afterSummary = ((doc as any).lastAutoTable?.finalY ?? 140) + 18;
  autoTable(doc, {
    startY: afterSummary,
    head: [head],
    body: body as never,
    foot: [[{ content: 'Total', colSpan: cols - 1 }, { content: money(t.total), styles: { halign: 'right' } }]],
    margin: { left: margin, right: margin, bottom: 50 },
    styles: { fontSize: 10, cellPadding: 6, textColor: 30, lineColor: [225, 225, 222], lineWidth: 0.4 },
    headStyles: { fillColor: [20, 20, 22], textColor: 255, fontStyle: 'bold' },
    footStyles: { fillColor: [20, 20, 22], textColor: 255, fontStyle: 'bold' },
    columnStyles: { [cols - 1]: { halign: 'right', cellWidth: 80 } },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index === cols - 1) data.cell.styles.halign = 'right';
    },
    didDrawPage: () => {
      const page = doc.getCurrentPageInfo().pageNumber;
      doc.setFontSize(8);
      doc.setTextColor(140);
      doc.text(`Fechou · ${cap(monthLabelLong(month))} · página ${page}`, pageW / 2, doc.internal.pageSize.getHeight() - 24, { align: 'center' });
    },
  });

  doc.save(`fechou-${month.slice(0, 7)}.pdf`);
}
