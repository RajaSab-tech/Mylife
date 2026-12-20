import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Plus, Download, Trash2, Wallet, TrendingUp, TrendingDown } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { useApp } from '@/context/AppContext';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  Select,
} from '@/components/ui';
import { todayIso } from '@/lib/calculations';
import { downloadCsv, formatCurrency } from '@/lib/security';
import type { ExpenseCategory } from '@/types';

const EXPENSE_CATS: ExpenseCategory[] = ['Food', 'Travel', 'Education', 'Shopping', 'Entertainment', 'Bills', 'Other'];
const INCOME_CATS: ExpenseCategory[] = ['Stipend', 'Allowance', 'Freelance', 'Other'];
const CHART_COLORS = ['#7C8CF8', '#A78BFA', '#86CFA7', '#F5C77E', '#F29A9A', '#7DD3FC', '#CBD5E1'];

export const ExpensesPage: React.FC = () => {
  const { data, addExpense, deleteExpense, updateSettings, notify } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [filterMonth, setFilterMonth] = useState(format(new Date(), 'yyyy-MM'));

  // Form
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Food');
  const [txDate, setTxDate] = useState(todayIso());
  const [note, setNote] = useState('');
  const [budgetEdit, setBudgetEdit] = useState(false);
  const [budgetInput, setBudgetInput] = useState(String(data.settings.monthly_budget));

  const currency = data.settings.currency;

  const monthlyTx = useMemo(
    () =>
      data.expenses
        .filter((e) => (filterMonth ? e.tx_date.startsWith(filterMonth) : true))
        .sort((a, b) => b.tx_date.localeCompare(a.tx_date)),
    [data.expenses, filterMonth],
  );

  const visibleTx = monthlyTx.filter((e) => (filterType === 'all' ? true : e.tx_type === filterType));

  const totalIncome = monthlyTx.filter((e) => e.tx_type === 'income').reduce((s, e) => s + e.amount, 0);
  const totalExpense = monthlyTx.filter((e) => e.tx_type === 'expense').reduce((s, e) => s + e.amount, 0);
  const balance = totalIncome - totalExpense;
  const budgetPct = data.settings.monthly_budget > 0 ? Math.round((totalExpense / data.settings.monthly_budget) * 100) : 0;

  const categoryChart = useMemo(() => {
    const map = new Map<string, number>();
    monthlyTx
      .filter((e) => e.tx_type === 'expense')
      .forEach((e) => map.set(e.category, (map.get(e.category) ?? 0) + e.amount));
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [monthlyTx]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(amount);
    if (!title.trim() || !Number.isFinite(val) || val <= 0) return;
    addExpense({
      tx_type: txType,
      amount: val,
      category,
      tx_date: txDate,
      title: title.trim(),
      note: note.trim(),
    });
    setTitle('');
    setAmount('');
    setNote('');
    setModalOpen(false);
    notify(`${txType === 'income' ? 'Income' : 'Expense'} recorded.`);
  };

  const exportCsv = () => {
    downloadCsv(
      `expenses-${filterMonth || 'all'}.csv`,
      ['Date', 'Type', 'Title', 'Category', 'Amount', 'Note'],
      visibleTx.map((e) => [e.tx_date, e.tx_type, e.title, e.category, e.amount, e.note]),
    );
    notify('Expense report CSV exported.');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Expense Tracker"
        subtitle="Manage income, daily expenses, monthly budgets, and savings."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Input
              type="month"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="h-9 text-xs w-auto"
              aria-label="Filter month"
            />
            <Button variant="secondary" size="sm" onClick={exportCsv} disabled={visibleTx.length === 0}>
              <Download className="w-4 h-4" /> CSV
            </Button>
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" /> Transaction
            </Button>
          </div>
        }
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-ink-secondary">Income</span>
            <TrendingUp className="w-4 h-4 text-success-text" />
          </div>
          <p className="text-2xl font-bold text-success-text mt-1">{formatCurrency(totalIncome, currency)}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-ink-secondary">Expenses</span>
            <TrendingDown className="w-4 h-4 text-danger-text" />
          </div>
          <p className="text-2xl font-bold text-danger-text mt-1">{formatCurrency(totalExpense, currency)}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-ink-secondary">Net Balance / Savings</span>
            <Wallet className="w-4 h-4 text-primary-text" />
          </div>
          <p className={`text-2xl font-bold mt-1 ${balance >= 0 ? 'text-ink' : 'text-danger-text'}`}>
            {formatCurrency(balance, currency)}
          </p>
        </Card>
      </div>

      {/* Budget + Category Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold text-ink">Monthly Budget</h2>
              <button
                type="button"
                onClick={() => {
                  setBudgetInput(String(data.settings.monthly_budget));
                  setBudgetEdit((v) => !v);
                }}
                className="text-xs text-primary-text hover:underline"
              >
                {budgetEdit ? 'Cancel' : 'Edit'}
              </button>
            </div>
            {budgetEdit ? (
              <form
                className="flex gap-2 my-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  updateSettings({ monthly_budget: Math.max(0, Number(budgetInput) || 0) });
                  setBudgetEdit(false);
                  notify('Monthly budget updated.');
                }}
              >
                <Input type="number" min="0" value={budgetInput} onChange={(e) => setBudgetInput(e.target.value)} />
                <Button type="submit" size="sm">Save</Button>
              </form>
            ) : (
              <p className="text-2xl font-bold text-ink">
                {formatCurrency(totalExpense, currency)}{' '}
                <span className="text-xs font-normal text-ink-secondary">
                  / {formatCurrency(data.settings.monthly_budget, currency)}
                </span>
              </p>
            )}
            <ProgressBar
              value={budgetPct}
              colorClass={budgetPct >= 100 ? 'bg-danger' : budgetPct >= 80 ? 'bg-warning' : 'bg-success'}
              className="mt-3 h-2.5"
            />
            <p className="text-xs text-ink-secondary mt-2">
              {budgetPct >= 100
                ? `Over budget by ${formatCurrency(totalExpense - data.settings.monthly_budget, currency)}.`
                : `${formatCurrency(data.settings.monthly_budget - totalExpense, currency)} remaining (${budgetPct}% used).`}
            </p>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-ink mb-2">Category Breakdown</h2>
          {categoryChart.length === 0 ? (
            <p className="text-xs text-ink-secondary py-10 text-center">No expenses logged for this period.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
              <div className="h-[190px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categoryChart} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={3}>
                      {categoryChart.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number) => formatCurrency(val, currency)}
                      contentStyle={{
                        backgroundColor: 'var(--color-surface)',
                        borderColor: 'var(--color-border)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {categoryChart.map((item, i) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-ink-secondary">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                      {item.name}
                    </span>
                    <span className="font-semibold text-ink">{formatCurrency(item.value, currency)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Transaction History */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-sm font-semibold text-ink">Transaction History</h2>
          <div className="flex gap-1.5">
            {(['all', 'expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`px-3 py-1 rounded-full text-xs font-medium capitalize ${
                  filterType === t ? 'bg-primary text-white' : 'bg-surface-muted text-ink-secondary'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {visibleTx.length === 0 ? (
          <EmptyState
            icon={<Wallet className="w-5 h-5" />}
            title="No transactions yet"
            description="Record income or expenses to track spending habits and monthly savings."
            action={<Button size="sm" onClick={() => setModalOpen(true)}>Add Transaction</Button>}
          />
        ) : (
          <div className="divide-y divide-line">
            {visibleTx.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between py-3 gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-ink truncate">{tx.title}</p>
                    <Badge tone="primary">{tx.category}</Badge>
                    {tx.is_demo && <Badge tone="secondary">Demo</Badge>}
                  </div>
                  <p className="text-[11px] text-ink-tertiary mt-0.5">{tx.tx_date}{tx.note ? ` • ${tx.note}` : ''}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-sm font-bold ${tx.tx_type === 'income' ? 'text-success-text' : 'text-danger-text'}`}>
                    {tx.tx_type === 'income' ? '+' : '-'}{formatCurrency(tx.amount, currency)}
                  </span>
                  <Button variant="ghost" size="icon" onClick={() => deleteExpense(tx.id)}>
                    <Trash2 className="w-3.5 h-3.5 text-danger-text" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Transaction">
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Type"
              value={txType}
              onChange={(e) => {
                const next = e.target.value as 'expense' | 'income';
                setTxType(next);
                setCategory(next === 'income' ? 'Stipend' : 'Food');
              }}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </Select>
            <Input label="Amount" type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g., Campus lunch" />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
              {(txType === 'income' ? INCOME_CATS : EXPENSE_CATS).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
            <Input label="Date" type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} />
          </div>
          <Input label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Transaction</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
