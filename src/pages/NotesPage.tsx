import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Pin,
  Star,
  Archive,
  Trash2,
  LayoutGrid,
  List,
  FileText,
  Image as ImageIcon,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  SaveStatusBadge,
  Select,
  Textarea,
} from '@/components/ui';
import { generateUuid } from '@/lib/crypto';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, readImageAsDataUrl, validateFileUpload } from '@/lib/security';
import type { Note, NoteCategory, SaveStatus } from '@/types';

const CATEGORIES: NoteCategory[] = [
  'Programming',
  'College',
  'Internship',
  'Interview Preparation',
  'Personal Ideas',
  'Projects',
  'Other',
];

const PASTEL_COLORS = [
  { label: 'White', value: '#FFFFFF' },
  { label: 'Sky Blue', value: '#EEF0FF' },
  { label: 'Lavender', value: '#F3EFFE' },
  { label: 'Mint', value: '#E8F7EF' },
  { label: 'Amber', value: '#FEF6E7' },
  { label: 'Rose', value: '#FDEEEE' },
];

export const NotesPage: React.FC = () => {
  const { data, addNote, updateNote, deleteNote, notify } = useApp();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('All');
  const [showArchived, setShowArchived] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [activeNote, setActiveNote] = useState<Note | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [tagDraft, setTagDraft] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<number | null>(null);

  const filtered = useMemo(() => {
    return [...data.notes]
      .filter((n) => n.is_archived === showArchived)
      .filter((n) => (catFilter === 'All' ? true : n.category === catFilter))
      .filter((n) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
        return b.updated_at.localeCompare(a.updated_at);
      });
  }, [data.notes, showArchived, catFilter, search]);

  useEffect(() => {
    setTagDraft(activeNote ? activeNote.tags.join(', ') : '');
    setSaveStatus('idle');
  }, [activeNote?.id]);

  const createNew = () => {
    const created = addNote({
      title: 'Untitled Note',
      content: '',
      category: 'Personal Ideas',
      color: '#FFFFFF',
      tags: [],
      is_pinned: false,
      is_favorite: false,
      is_archived: false,
      attachments: [],
    });
    setActiveNote(created);
  };

  const patchDraft = <K extends keyof Note>(key: K, value: Note[K]) => {
    if (!activeNote) return;
    const next = { ...activeNote, [key]: value };
    setActiveNote(next);
    setSaveStatus('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      updateNote(next.id, { [key]: value });
      setSaveStatus('saved');
    }, 450);
  };

  const attachImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeNote) return;
    const check = validateFileUpload(file, ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES);
    if (!check.ok) {
      notify(check.error, 'error');
      return;
    }
    try {
      const url = await readImageAsDataUrl(file, 960, 0.78);
      const next = [
        ...activeNote.attachments,
        { id: generateUuid(), name: file.name, mime_type: file.type, size: file.size, data_url: url },
      ];
      patchDraft('attachments', next);
      notify('Image attached to note.');
    } catch {
      notify('Failed to attach image.', 'error');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Notes"
        subtitle="Capture programming snippets, lecture notes, interview prep, and ideas."
        actions={
          <Button onClick={createNew}>
            <Plus className="w-4 h-4" /> New Note
          </Button>
        }
      />

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-tertiary absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes, tags..."
            className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface border border-line text-sm text-ink outline-none focus:border-primary"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-10 px-3 rounded-xl bg-surface border border-line text-xs text-ink"
            aria-label="Filter category"
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <Button
            variant={showArchived ? 'soft' : 'secondary'}
            size="sm"
            className="h-10"
            onClick={() => setShowArchived((v) => !v)}
          >
            <Archive className="w-3.5 h-3.5" />
            {showArchived ? 'Archived' : 'Archive'}
          </Button>
          <div className="flex rounded-xl border border-line bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-lg ${viewMode === 'grid' ? 'bg-primary-soft text-primary-text' : 'text-ink-tertiary'}`}
              aria-label="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg ${viewMode === 'list' ? 'bg-primary-soft text-primary-text' : 'text-ink-tertiary'}`}
              aria-label="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Notes Grid / List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-6 h-6" />}
          title={showArchived ? 'No archived notes' : 'No notes yet'}
          description="Create rich notes with pastel labels, tags, pinning, and automatic saving."
          action={!showArchived ? <Button onClick={createNew}>Create First Note</Button> : undefined}
        />
      ) : (
        <div
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'
              : 'space-y-2.5'
          }
        >
          {filtered.map((note) => (
            <div
              key={note.id}
              onClick={() => setActiveNote(note)}
              className="cursor-pointer rounded-card border border-line shadow-card p-4 hover:border-primary/40 transition-all bg-surface flex flex-col justify-between min-h-[132px]"
              style={{
                backgroundColor:
                  document.documentElement.classList.contains('dark') ? undefined : note.color,
              }}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-ink line-clamp-1">{note.title || 'Untitled Note'}</h3>
                  <div className="flex items-center gap-1 shrink-0">
                    {note.is_pinned && <Pin className="w-3.5 h-3.5 text-primary-text" />}
                    {note.is_favorite && <Star className="w-3.5 h-3.5 fill-warning text-warning" />}
                  </div>
                </div>
                <p className="text-xs text-ink-secondary mt-1.5 whitespace-pre-line line-clamp-3 leading-relaxed">
                  {note.content || 'Empty note...'}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 mt-3 pt-2 border-t border-line/70">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Badge tone="primary">{note.category}</Badge>
                  {note.is_demo && <Badge tone="secondary">Demo</Badge>}
                </div>
                <span className="text-[10px] text-ink-tertiary">{note.updated_at.slice(0, 10)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Note Editor Modal */}
      <Modal
        open={Boolean(activeNote)}
        onClose={() => setActiveNote(null)}
        title="Edit Note"
        maxWidthClass="max-w-2xl"
      >
        {activeNote && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <SaveStatusBadge status={saveStatus} />
              <div className="flex items-center gap-1">
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={attachImage} />
                <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                  <ImageIcon className="w-3.5 h-3.5" /> Image
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => patchDraft('is_pinned', !activeNote.is_pinned)}
                  title="Pin note"
                >
                  <Pin className={`w-4 h-4 ${activeNote.is_pinned ? 'text-primary-text' : ''}`} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => patchDraft('is_favorite', !activeNote.is_favorite)}
                  title="Favorite note"
                >
                  <Star className={`w-4 h-4 ${activeNote.is_favorite ? 'fill-warning text-warning' : ''}`} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    patchDraft('is_archived', !activeNote.is_archived);
                    setActiveNote(null);
                    notify(activeNote.is_archived ? 'Note unarchived.' : 'Note archived.', 'info');
                  }}
                  title="Archive note"
                >
                  <Archive className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => setDeleteId(activeNote.id)} title="Delete note">
                  <Trash2 className="w-4 h-4 text-danger-text" />
                </Button>
              </div>
            </div>

            <Input
              label="Title"
              value={activeNote.title}
              onChange={(e) => patchDraft('title', e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Category"
                value={activeNote.category}
                onChange={(e) => patchDraft('category', e.target.value as NoteCategory)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
              <Input
                label="Tags (comma separated)"
                value={tagDraft}
                onChange={(e) => {
                  setTagDraft(e.target.value);
                  patchDraft(
                    'tags',
                    e.target.value.split(',').map((t) => t.trim()).filter(Boolean),
                  );
                }}
                placeholder="react, exam, notes"
              />
            </div>

            {/* Color Label Swatches */}
            <div>
              <p className="text-xs font-medium text-ink-secondary mb-1.5">Card color label (light mode)</p>
              <div className="flex items-center gap-2">
                {PASTEL_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    onClick={() => patchDraft('color', c.value)}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      activeNote.color === c.value ? 'border-primary scale-110' : 'border-line'
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>
            </div>

            <Textarea
              label="Content"
              rows={9}
              value={activeNote.content}
              onChange={(e) => patchDraft('content', e.target.value)}
              placeholder="Write your note here... Autosaves automatically."
            />

            {activeNote.attachments.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {activeNote.attachments.map((att) => (
                  att.data_url ? (
                    <img
                      key={att.id}
                      src={att.data_url}
                      alt={att.name}
                      className="w-full h-32 object-cover rounded-xl border border-line"
                    />
                  ) : null
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Note"
        message="This note will be permanently deleted."
        onConfirm={() => {
          if (deleteId) {
            deleteNote(deleteId);
            setActiveNote(null);
            notify('Note deleted.', 'info');
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
