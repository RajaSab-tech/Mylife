import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  SlidersHorizontal,
  Clock,
  CheckSquare,
  FileText,
  BookOpen,
  Calendar,
  FolderLock,
  Target,
  Briefcase,
  GraduationCap,
  Wallet,
  Lock,
  ArrowUpRight,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Badge, Button, HighlightText } from '@/components/ui';
import { getDateRangeFromPreset, matchesDateRange } from '@/lib/calculations';
import type { DateFilterPreset, SearchModule, TaskPriority } from '@/types';

const RECENT_KEY = 'mylife_recent_searches';

interface SearchResult {
  id: string;
  module: Exclude<SearchModule, 'all'>;
  title: string;
  snippet: string;
  date: string;
  path: string;
  tags: string[];
  isFavorite?: boolean;
  status?: string;
  priority?: TaskPriority;
  mimeType?: string;
  relevance: number;
}

const MODULE_META: Record<Exclude<SearchModule, 'all'>, { label: string; icon: React.ReactNode }> = {
  tasks: { label: 'Tasks', icon: <CheckSquare className="w-3.5 h-3.5" /> },
  notes: { label: 'Notes', icon: <FileText className="w-3.5 h-3.5" /> },
  diary: { label: 'Diary', icon: <BookOpen className="w-3.5 h-3.5" /> },
  events: { label: 'Events', icon: <Calendar className="w-3.5 h-3.5" /> },
  documents: { label: 'Documents', icon: <FolderLock className="w-3.5 h-3.5" /> },
  goals: { label: 'Goals', icon: <Target className="w-3.5 h-3.5" /> },
  internship: { label: 'Internship', icon: <Briefcase className="w-3.5 h-3.5" /> },
  study: { label: 'Study', icon: <GraduationCap className="w-3.5 h-3.5" /> },
  expenses: { label: 'Expenses', icon: <Wallet className="w-3.5 h-3.5" /> },
};

const DATE_PRESETS: { value: DateFilterPreset; label: string }[] = [
  { value: 'all', label: 'Any date' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last7', label: 'Last 7 days' },
  { value: 'last30', label: 'Last 30 days' },
  { value: 'thisMonth', label: 'This month' },
  { value: 'prevMonth', label: 'Previous month' },
  { value: 'thisYear', label: 'This year' },
  { value: 'custom', label: 'Custom range' },
];

export const UniversalSearchModal: React.FC = () => {
  const { searchOpen, setSearchOpen, data, diaryUnlocked } = useApp();
  const navigate = useNavigate();

  const [rawQuery, setRawQuery] = useState('');
  const [query, setQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<SearchModule>('all');
  const [datePreset, setDatePreset] = useState<DateFilterPreset>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [favOnly, setFavOnly] = useState(false);
  const [docTypeFilter, setDocTypeFilter] = useState<'all' | 'pdf' | 'image' | 'doc'>('all');
  const [sortBy, setSortBy] = useState<'relevance' | 'newest' | 'oldest'>('relevance');
  const [showFilters, setShowFilters] = useState(false);
  const [limit, setLimit] = useState(20);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    } catch {
      return [];
    }
  });

  // Debounce search input (200ms)
  useEffect(() => {
    const timer = setTimeout(() => setQuery(rawQuery.trim()), 200);
    return () => clearTimeout(timer);
  }, [rawQuery]);

  // Reset limit on filter change
  useEffect(() => {
    setLimit(20);
  }, [query, moduleFilter, datePreset, tagFilter, statusFilter, priorityFilter, favOnly, docTypeFilter]);

  const diaryProtected = data.settings.diary_lock_required && data.settings.pin_enabled && !diaryUnlocked;

  const scoreText = (fields: string[], q: string): number => {
    if (!q) return 1;
    const ql = q.toLowerCase();
    let score = 0;
    fields.forEach((f, idx) => {
      const fl = (f ?? '').toLowerCase();
      if (!fl) return;
      if (fl === ql) score += idx === 0 ? 10 : 5;
      else if (fl.startsWith(ql)) score += idx === 0 ? 7 : 3;
      else if (fl.includes(ql)) score += idx === 0 ? 4 : 2;
    });
    return score;
  };

  const results = useMemo<SearchResult[]>(() => {
    const range = getDateRangeFromPreset(datePreset, customStart, customEnd);
    const items: SearchResult[] = [];
    const tagQ = tagFilter.trim().toLowerCase();

    const push = (r: SearchResult) => {
      if (moduleFilter !== 'all' && r.module !== moduleFilter) return;
      if (!matchesDateRange(r.date, range)) return;
      if (tagQ && !r.tags.some((t) => t.toLowerCase().includes(tagQ))) return;
      if (favOnly && !r.isFavorite) return;
      if (statusFilter !== 'all' && r.module === 'tasks' && r.status !== statusFilter) return;
      if (statusFilter !== 'all' && r.module !== 'tasks') return;
      if (priorityFilter !== 'all' && r.module === 'tasks' && r.priority !== priorityFilter) return;
      if (priorityFilter !== 'all' && r.module !== 'tasks') return;
      if (docTypeFilter !== 'all') {
        if (r.module !== 'documents') return;
        const mime = r.mimeType ?? '';
        if (docTypeFilter === 'pdf' && !mime.includes('pdf')) return;
        if (docTypeFilter === 'image' && !mime.startsWith('image/')) return;
        if (docTypeFilter === 'doc' && !mime.includes('word') && !mime.includes('text')) return;
      }
      if (query && r.relevance <= 0) return;
      items.push(r);
    };

    data.tasks.forEach((t) =>
      push({
        id: t.id,
        module: 'tasks',
        title: t.title,
        snippet: t.description || `${t.category} • ${t.priority} priority`,
        date: t.due_date || t.created_at,
        path: '/tasks',
        tags: t.tags,
        isFavorite: t.is_favorite,
        status: t.status,
        priority: t.priority,
        relevance: scoreText([t.title, t.description, t.category, t.tags.join(' ')], query),
      }),
    );

    data.notes.forEach((n) =>
      push({
        id: n.id,
        module: 'notes',
        title: n.title,
        snippet: n.content.slice(0, 140),
        date: n.updated_at,
        path: '/notes',
        tags: n.tags,
        isFavorite: n.is_favorite,
        relevance: scoreText([n.title, n.content, n.category, n.tags.join(' ')], query),
      }),
    );

    // Protect private diary content from appearing in search when locked
    if (!diaryProtected) {
      data.diary_entries.forEach((d) =>
        push({
          id: d.id,
          module: 'diary',
          title: d.title || `Diary entry • ${d.entry_date}`,
          snippet: (d.content || d.highlights || d.learned).slice(0, 140),
          date: d.entry_date,
          path: '/diary',
          tags: d.tags,
          isFavorite: d.is_favorite,
          relevance: scoreText([d.title, d.content, d.highlights, d.learned, d.gratitude, d.tags.join(' ')], query),
        }),
      );
    }

    data.events.forEach((e) =>
      push({
        id: e.id,
        module: 'events',
        title: e.title,
        snippet: e.description || `${e.category} • ${e.event_date}`,
        date: e.event_date,
        path: '/calendar',
        tags: [e.category],
        relevance: scoreText([e.title, e.description, e.category], query),
      }),
    );

    data.documents.forEach((d) =>
      push({
        id: d.id,
        module: 'documents',
        title: d.name,
        snippet: d.description || `${d.category} • ${d.safe_filename}`,
        date: d.created_at,
        path: '/documents',
        tags: d.tags,
        isFavorite: d.is_favorite,
        mimeType: d.mime_type,
        relevance: scoreText([d.name, d.description, d.category, d.safe_filename, d.tags.join(' ')], query),
      }),
    );

    data.goals.forEach((g) =>
      push({
        id: g.id,
        module: 'goals',
        title: g.title,
        snippet: g.description || `${g.category} • ${g.progress}% complete`,
        date: g.target_date || g.created_at,
        path: '/goals',
        tags: [g.category],
        relevance: scoreText([g.title, g.description, g.category], query),
      }),
    );

    data.internship_logs.forEach((l) =>
      push({
        id: l.id,
        module: 'internship',
        title: `Work Log • ${l.log_date}`,
        snippet: l.work_completed.slice(0, 140),
        date: l.log_date,
        path: '/internship',
        tags: l.technologies_used,
        relevance: scoreText([l.work_completed, l.tasks_assigned, l.learning_outcomes, l.technologies_used.join(' ')], query),
      }),
    );

    data.study_topics.forEach((st) =>
      push({
        id: st.id,
        module: 'study',
        title: st.title,
        snippet: `${st.chapter} • ${st.kind}`,
        date: st.due_date || st.created_at,
        path: '/study',
        tags: [st.kind],
        relevance: scoreText([st.title, st.chapter, st.kind], query),
      }),
    );

    data.expenses.forEach((ex) =>
      push({
        id: ex.id,
        module: 'expenses',
        title: ex.title,
        snippet: `${ex.tx_type} • ${ex.category} • ${ex.amount}`,
        date: ex.tx_date,
        path: '/expenses',
        tags: [ex.category, ex.tx_type],
        relevance: scoreText([ex.title, ex.note, ex.category], query),
      }),
    );

    items.sort((a, b) => {
      if (sortBy === 'relevance' && query) return b.relevance - a.relevance;
      const ta = new Date(a.date).getTime() || 0;
      const tb = new Date(b.date).getTime() || 0;
      return sortBy === 'oldest' ? ta - tb : tb - ta;
    });

    return items;
  }, [
    data,
    query,
    moduleFilter,
    datePreset,
    customStart,
    customEnd,
    tagFilter,
    statusFilter,
    priorityFilter,
    favOnly,
    docTypeFilter,
    sortBy,
    diaryProtected,
  ]);

  if (!searchOpen) return null;

  const saveRecent = (term: string) => {
    const clean = term.trim();
    if (!clean || clean.length < 2) return;
    // Do not persist sensitive queries if diary is unlocked
    const next = [clean, ...recentSearches.filter((s) => s !== clean)].slice(0, 6);
    setRecentSearches(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const openResult = (r: SearchResult) => {
    saveRecent(rawQuery);
    setSearchOpen(false);
    navigate(r.path);
  };

  const clearAllFilters = () => {
    setRawQuery('');
    setQuery('');
    setModuleFilter('all');
    setDatePreset('all');
    setCustomStart('');
    setCustomEnd('');
    setTagFilter('');
    setStatusFilter('all');
    setPriorityFilter('all');
    setFavOnly(false);
    setDocTypeFilter('all');
    setSortBy('relevance');
  };

  const visible = results.slice(0, limit);

  return (
    <div
      className="fixed inset-0 z-[70] bg-ink/35 backdrop-blur-[2px] flex items-start justify-center p-2 sm:p-6 pt-6 sm:pt-14 animate-fade-in"
      onClick={() => setSearchOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Universal Search"
    >
      <div
        className="w-full max-w-2xl bg-surface border border-line rounded-2xl shadow-float overflow-hidden flex flex-col max-h-[86vh] animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-line">
          <Search className="w-4 h-4 text-ink-tertiary shrink-0" />
          <input
            type="text"
            autoFocus
            value={rawQuery}
            onChange={(e) => setRawQuery(e.target.value)}
            placeholder="Search tasks, notes, events, goals, internship logs, documents..."
            className="flex-1 bg-transparent text-sm text-ink placeholder:text-ink-tertiary outline-none"
          />
          {rawQuery && (
            <button
              type="button"
              onClick={() => setRawQuery('')}
              className="text-ink-tertiary hover:text-ink p-1"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <Button
            variant={showFilters ? 'soft' : 'ghost'}
            size="sm"
            onClick={() => setShowFilters((v) => !v)}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setSearchOpen(false)} aria-label="Close search">
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Module Pills */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-line overflow-x-auto">
          {(['all', ...Object.keys(MODULE_META)] as SearchModule[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModuleFilter(m)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                moduleFilter === m
                  ? 'bg-primary text-white'
                  : 'bg-surface-muted text-ink-secondary hover:text-ink'
              }`}
            >
              {m === 'all' ? 'All' : MODULE_META[m].label}
            </button>
          ))}
        </div>

        {/* Advanced Filter Panel */}
        {showFilters && (
          <div className="px-4 py-3 bg-bg-subtle border-b border-line grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <select
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value as DateFilterPreset)}
              className="h-8 px-2.5 rounded-lg bg-surface border border-line text-ink"
              aria-label="Date range"
            >
              {DATE_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="h-8 px-2.5 rounded-lg bg-surface border border-line text-ink"
              aria-label="Sort results"
            >
              <option value="relevance">Sort: Relevance</option>
              <option value="newest">Sort: Newest</option>
              <option value="oldest">Sort: Oldest</option>
            </select>

            <input
              type="text"
              placeholder="Filter by tag..."
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-surface border border-line text-ink placeholder:text-ink-tertiary"
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="h-8 px-2.5 rounded-lg bg-surface border border-line text-ink"
              aria-label="Task status"
            >
              <option value="all">Task Status: Any</option>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as typeof priorityFilter)}
              className="h-8 px-2.5 rounded-lg bg-surface border border-line text-ink"
              aria-label="Priority"
            >
              <option value="all">Priority: Any</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>

            <select
              value={docTypeFilter}
              onChange={(e) => setDocTypeFilter(e.target.value as typeof docTypeFilter)}
              className="h-8 px-2.5 rounded-lg bg-surface border border-line text-ink"
              aria-label="Document type"
            >
              <option value="all">Doc Type: Any</option>
              <option value="pdf">PDF</option>
              <option value="image">Image</option>
              <option value="doc">Word / Text</option>
            </select>

            {datePreset === 'custom' && (
              <>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="h-8 px-2.5 rounded-lg bg-surface border border-line text-ink"
                />
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="h-8 px-2.5 rounded-lg bg-surface border border-line text-ink"
                />
              </>
            )}

            <label className="flex items-center gap-2 text-ink-secondary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={favOnly}
                onChange={(e) => setFavOnly(e.target.checked)}
                className="rounded accent-primary"
              />
              Favorites only
            </label>

            <button
              type="button"
              onClick={clearAllFilters}
              className="text-left text-primary-text hover:underline font-medium"
            >
              Reset filters
            </button>
          </div>
        )}

        {/* Diary privacy notice */}
        {diaryProtected && (
          <div className="px-4 py-2 bg-warning-soft/70 text-warning-text text-[11px] flex items-center gap-2 border-b border-line">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Private Diary entries are excluded from search until unlocked inside the Diary module.</span>
          </div>
        )}

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {!query && recentSearches.length > 0 && (
            <div className="px-2 pb-2 mb-2 border-b border-line">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-medium text-ink-secondary flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Recent searches
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRecentSearches([]);
                    localStorage.removeItem(RECENT_KEY);
                  }}
                  className="text-[11px] text-ink-tertiary hover:text-ink"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setRawQuery(term)}
                    className="px-2.5 py-1 rounded-full bg-surface-muted text-xs text-ink-secondary hover:text-ink"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}

          {visible.length === 0 ? (
            <div className="py-12 text-center">
              <Search className="w-8 h-8 mx-auto text-ink-tertiary mb-2" />
              <p className="text-sm font-medium text-ink">No matching records</p>
              <p className="text-xs text-ink-secondary mt-1">
                Try another keyword, broaden your date filter, or add your first item.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between px-2 pb-1 text-[11px] text-ink-tertiary">
                <span>
                  Showing {visible.length} of {results.length} result{results.length === 1 ? '' : 's'}
                </span>
                <span>Press ESC to close</span>
              </div>
              {visible.map((r) => (
                <button
                  key={`${r.module}-${r.id}`}
                  type="button"
                  onClick={() => openResult(r)}
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-surface-muted transition-colors flex items-start justify-between gap-3 group"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge tone="primary" className="py-0">
                        {MODULE_META[r.module].icon}
                        {MODULE_META[r.module].label}
                      </Badge>
                      <span className="text-sm font-medium text-ink truncate">
                        <HighlightText text={r.title} query={query} />
                      </span>
                    </div>
                    {r.snippet && (
                      <p className="text-xs text-ink-secondary mt-1 line-clamp-1">
                        <HighlightText text={r.snippet} query={query} />
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-1 text-[10px] text-ink-tertiary">
                      <span>{r.date.slice(0, 10)}</span>
                      {r.tags.slice(0, 3).map((t) => (
                        <span key={t}>#{t}</span>
                      ))}
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-ink-tertiary group-hover:text-primary-text shrink-0 mt-1" />
                </button>
              ))}
              {results.length > limit && (
                <div className="pt-2 text-center">
                  <Button variant="secondary" size="sm" onClick={() => setLimit((l) => l + 20)}>
                    Load more ({results.length - limit} remaining)
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
