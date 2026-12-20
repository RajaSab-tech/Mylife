import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Lock,
  Plus,
  Search,
  Star,
  Trash2,
  Image as ImageIcon,
  ShieldCheck,
  BookOpen,
  Calendar,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  PageHeader,
  SaveStatusBadge,
  Select,
  Textarea,
} from '@/components/ui';
import { todayIso } from '@/lib/calculations';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, readImageAsDataUrl, validateFileUpload } from '@/lib/security';
import type { DiaryEntry, DiaryMood, SaveStatus } from '@/types';

const MOODS: { value: DiaryMood; label: string; emoji: string }[] = [
  { value: 'happy', label: 'Happy', emoji: '😊' },
  { value: 'calm', label: 'Calm', emoji: '🌿' },
  { value: 'grateful', label: 'Grateful', emoji: '🙏' },
  { value: 'productive', label: 'Productive', emoji: '✨' },
  { value: 'tired', label: 'Tired', emoji: '😴' },
  { value: 'stressed', label: 'Stressed', emoji: '😵' },
  { value: 'sad', label: 'Sad', emoji: '🌧️' },
  { value: 'anxious', label: 'Anxious', emoji: '💭' },
];

export const DiaryPage: React.FC = () => {
  const {
    data,
    diaryUnlocked,
    unlockDiaryWithPin,
    lockDiary,
    addDiaryEntry,
    updateDiaryEntry,
    deleteDiaryEntry,
    notify,
  } = useApp();

  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(data.diary_entries[0]?.id ?? null);
  const [search, setSearch] = useState('');
  const [moodFilter, setMoodFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const fileRef = useRef<HTMLInputElement>(null);

  const needsUnlock = data.settings.diary_lock_required && data.settings.pin_enabled && !diaryUnlocked;

  const filtered = useMemo(() => {
    return [...data.diary_entries]
      .sort((a, b) => b.entry_date.localeCompare(a.entry_date))
      .filter((e) => (moodFilter === 'all' ? true : e.mood === moodFilter))
      .filter((e) => (dateFilter ? e.entry_date === dateFilter : true))
      .filter((e) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          e.title.toLowerCase().includes(q) ||
          e.content.toLowerCase().includes(q) ||
          e.highlights.toLowerCase().includes(q) ||
          e.gratitude.toLowerCase().includes(q) ||
          e.learned.toLowerCase().includes(q)
        );
      });
  }, [data.diary_entries, moodFilter, dateFilter, search]);

  const activeEntry = useMemo(
    () => data.diary_entries.find((e) => e.id === selectedId) ?? filtered[0] ?? null,
    [data.diary_entries, selectedId, filtered],
  );

  // Local draft with debounced autosave
  const [draft, setDraft] = useState<DiaryEntry | null>(activeEntry);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setDraft(activeEntry);
    setSaveStatus('idle');
  }, [activeEntry?.id]);

  const updateField = <K extends keyof DiaryEntry>(key: K, value: DiaryEntry[K]) => {
    if (!draft) return;
    const next = { ...draft, [key]: value };
    setDraft(next);
    setSaveStatus('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      try {
        updateDiaryEntry(next.id, { [key]: value });
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
    }, 550);
  };

  const handleCreate = () => {
    const created = addDiaryEntry({
      entry_date: todayIso(),
      title: `Reflection • ${todayIso()}`,
      mood: 'calm',
      content: '',
      highlights: '',
      learned: '',
      achievements: '',
      mistakes: '',
      challenges: '',
      gratitude: '',
      tomorrow_plan: '',
      tags: [],
      images: [],
      is_favorite: false,
    });
    setSelectedId(created.id);
    setDraft(created);
    notify('New private diary entry created.');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !draft) return;
    const check = validateFileUpload(file, ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES);
    if (!check.ok) {
      notify(check.error, 'error');
      return;
    }
    try {
      const dataUrl = await readImageAsDataUrl(file, 960, 0.78);
      const nextImages = [...(draft.images ?? []), dataUrl];
      updateField('images', nextImages);
      notify('Memory image attached privately.');
    } catch {
      notify('Could not process image.', 'error');
    }
    e.target.value = '';
  };

  if (needsUnlock) {
    return (
      <div className="max-w-md mx-auto py-12 animate-fade-in">
        <Card className="p-6 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-primary-soft text-primary-text flex items-center justify-center mb-4">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-ink">Private Diary Locked</h1>
          <p className="text-xs text-ink-secondary mt-1.5 leading-relaxed">
            Your diary entries receive extra privacy protection and are hidden from global search until unlocked.
          </p>
          <form
            className="mt-5 space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await unlockDiaryWithPin(pinInput);
              if (!ok) {
                setPinError('Incorrect PIN.');
                setPinInput('');
              } else {
                setPinError('');
                setPinInput('');
              }
            }}
          >
            <Input
              type="password"
              inputMode="numeric"
              placeholder="Enter privacy PIN"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              className="text-center tracking-[0.3em]"
              autoFocus
            />
            {pinError && <p className="text-xs text-danger-text">{pinError}</p>}
            <Button type="submit" className="w-full" disabled={pinInput.length < 4}>
              <ShieldCheck className="w-4 h-4" /> Unlock Diary
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <PageHeader
        title="Private Diary"
        subtitle="Your safe space for daily reflections, gratitude, and memories."
        actions={
          <div className="flex items-center gap-2">
            {data.settings.pin_enabled && (
              <Button variant="secondary" size="sm" onClick={lockDiary}>
                <Lock className="w-3.5 h-3.5" /> Lock Diary
              </Button>
            )}
            <Button onClick={handleCreate}>
              <Plus className="w-4 h-4" /> New Entry
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Entry Sidebar List */}
        <div className="lg:col-span-4 space-y-3">
          <Card className="p-3 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-ink-tertiary absolute left-3 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search diary privately..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-bg-subtle border border-line text-xs text-ink outline-none focus:border-primary"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Select value={moodFilter} onChange={(e) => setMoodFilter(e.target.value)}>
                <option value="all">All moods</option>
                {MOODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.emoji} {m.label}
                  </option>
                ))}
              </Select>
              <Input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
            </div>
          </Card>

          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-0.5">
            {filtered.length === 0 ? (
              <EmptyState
                icon={<BookOpen className="w-5 h-5" />}
                title="No entries yet"
                description="Write your first private daily reflection."
              />
            ) : (
              filtered.map((entry) => {
                const moodMeta = MOODS.find((m) => m.value === entry.mood);
                const selected = draft?.id === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedId(entry.id)}
                    className={`w-full text-left p-3.5 rounded-card border transition-all ${
                      selected
                        ? 'bg-primary-soft/60 border-primary/40 shadow-sm'
                        : 'bg-surface border-line hover:border-line-strong'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-ink-secondary inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {entry.entry_date}
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="text-sm" title={moodMeta?.label}>{moodMeta?.emoji}</span>
                        {entry.is_favorite && <Star className="w-3.5 h-3.5 fill-warning text-warning" />}
                      </div>
                    </div>
                    <p className="text-sm font-semibold text-ink truncate mt-1">{entry.title || 'Untitled Reflection'}</p>
                    <p className="text-xs text-ink-secondary line-clamp-1 mt-0.5">
                      {entry.content || entry.highlights || 'Empty reflection'}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Guided Diary Editor */}
        <div className="lg:col-span-8">
          {!draft ? (
            <EmptyState
              icon={<BookOpen className="w-6 h-6" />}
              title="Select or create a diary entry"
              description="Entries autosave privately as you type and never leak into notifications or console logs."
              action={<Button onClick={handleCreate}>Write Today&apos;s Entry</Button>}
            />
          ) : (
            <Card className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
                <div className="flex items-center gap-2">
                  <Input
                    type="date"
                    value={draft.entry_date}
                    onChange={(e) => updateField('entry_date', e.target.value)}
                    className="h-8 text-xs w-auto"
                  />
                  <SaveStatusBadge status={saveStatus} />
                  {draft.is_demo && <Badge tone="secondary">Demo</Badge>}
                </div>
                <div className="flex items-center gap-1.5">
                  <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleImageUpload} />
                  <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                    <ImageIcon className="w-3.5 h-3.5" /> Add Photo
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => updateField('is_favorite', !draft.is_favorite)}
                    aria-label="Favorite entry"
                  >
                    <Star className={`w-4 h-4 ${draft.is_favorite ? 'fill-warning text-warning' : ''}`} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setDeleteTarget(draft.id)}
                    aria-label="Delete entry"
                  >
                    <Trash2 className="w-4 h-4 text-danger-text" />
                  </Button>
                </div>
              </div>

              <Input
                value={draft.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="Give today a title..."
                className="text-base font-semibold bg-transparent border-transparent px-0 focus:bg-transparent focus:border-line"
              />

              {/* Mood Selector */}
              <div>
                <p className="text-xs font-medium text-ink-secondary mb-2">How are you feeling?</p>
                <div className="flex flex-wrap gap-1.5">
                  {MOODS.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => updateField('mood', m.value)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                        draft.mood === m.value
                          ? 'bg-primary-soft border-primary text-primary-text'
                          : 'bg-bg-subtle border-line text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {m.emoji} {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Guided Daily Template */}
              <div className="space-y-3.5">
                <Textarea
                  label="1. How was my day?"
                  rows={4}
                  value={draft.content}
                  onChange={(e) => updateField('content', e.target.value)}
                  placeholder="Write freely about your day..."
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Textarea
                    label="2. What did I learn today?"
                    rows={2}
                    value={draft.learned}
                    onChange={(e) => updateField('learned', e.target.value)}
                  />
                  <Textarea
                    label="3. What did I achieve?"
                    rows={2}
                    value={draft.achievements}
                    onChange={(e) => updateField('achievements', e.target.value)}
                  />
                  <Textarea
                    label="4. What mistakes did I make?"
                    rows={2}
                    value={draft.mistakes}
                    onChange={(e) => updateField('mistakes', e.target.value)}
                  />
                  <Textarea
                    label="5. What am I grateful for?"
                    rows={2}
                    value={draft.gratitude}
                    onChange={(e) => updateField('gratitude', e.target.value)}
                  />
                  <Textarea
                    label="6. What should I improve tomorrow?"
                    rows={2}
                    value={draft.tomorrow_plan}
                    onChange={(e) => updateField('tomorrow_plan', e.target.value)}
                  />
                  <Textarea
                    label="Daily Highlights & Challenges"
                    rows={2}
                    value={draft.highlights}
                    onChange={(e) => updateField('highlights', e.target.value)}
                  />
                </div>
              </div>

              {/* Attached Photos */}
              {draft.images?.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-ink-secondary mb-2">Attached Memories</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {draft.images.map((src, idx) => (
                      <div key={idx} className="relative group rounded-xl overflow-hidden border border-line">
                        <img src={src} alt={`Diary memory ${idx + 1}`} className="w-full h-32 object-cover" />
                        <button
                          type="button"
                          onClick={() => updateField('images', draft.images.filter((_, i) => i !== idx))}
                          className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-surface/90 text-danger-text opacity-0 group-hover:opacity-100 transition-opacity"
                          aria-label="Remove photo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Diary Entry"
        message="This private entry and its attached images will be permanently removed."
        onConfirm={() => {
          if (deleteTarget) {
            deleteDiaryEntry(deleteTarget);
            if (selectedId === deleteTarget) setSelectedId(null);
            notify('Diary entry deleted.', 'info');
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
