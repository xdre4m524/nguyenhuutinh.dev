'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { siteConfig, type SocialType } from '@/lib/site-config';
import { isSocialType, validateSocialsPayload } from '@/lib/socials-schema';
import { socialIconFor } from '@/components/portfolio/social-icons';

type Row = { id: string; type: SocialType; url: string; label: string };

type EditorStatusPayload = {
  liveStorage?: boolean;
  configured?: boolean;
  devMode?: boolean;
  missing?: string[];
  source?: 'kv' | 'static' | 'empty';
  email?: string | null;
  socials?: unknown[];
};

type SaveState =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved'; message: string }
  | { kind: 'error'; message: string };

const catalog = siteConfig.socialCatalog;
const placeholderFor = (type: SocialType) =>
  catalog.find((entry) => entry.type === type)?.placeholder ?? 'https://…';
const defaultLabelFor = (type: SocialType) =>
  catalog.find((entry) => entry.type === type)?.label ?? 'Link';

let rowIdCounter = 0;
function nextRowId() {
  rowIdCounter += 1;
  return `row-${rowIdCounter}`;
}

function toRows(data: unknown[]): Row[] {
  return data
    .filter(
      (entry): entry is Record<string, unknown> =>
        Boolean(entry) && typeof entry === 'object',
    )
    .map((entry) => ({
      id: nextRowId(),
      type: isSocialType(entry.type) ? entry.type : 'custom',
      url: typeof entry.url === 'string' ? entry.url : '',
      label: typeof entry.label === 'string' ? entry.label : '',
    }));
}

function serializeRows(rows: Row[]): string {
  const cleaned = rows
    .filter((row) => row.url.trim())
    .map((row) => {
      const entry: Record<string, string> = {
        type: row.type,
        url: row.url.trim(),
      };
      if (row.label.trim()) entry.label = row.label.trim();
      return entry;
    });
  return `${JSON.stringify(cleaned, null, 2)}\n`;
}

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function SocialEditorPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [savedJson, setSavedJson] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [liveMode, setLiveMode] = useState<
    'checking' | 'ready' | 'missing' | 'error' | 'local'
  >('checking');
  const [devMode, setDevMode] = useState(false);
  const [missingConfig, setMissingConfig] = useState<string[]>([]);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [dataSource, setDataSource] = useState<'kv' | 'static' | 'empty' | null>(null);
  const [saveState, setSaveState] = useState<SaveState>({ kind: 'idle' });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadInitial() {
      let editorApiError: string | null = null;

      try {
        const editorResponse = await fetch('/editor/api/socials', {
          cache: 'no-store',
          credentials: 'same-origin',
          redirect: 'manual',
          signal: controller.signal,
        });

        if (
          editorResponse.type === 'opaqueredirect' ||
          editorResponse.status === 302
        ) {
          editorApiError =
            'Cloudflare Access session expired. Reload the page to sign in again.';
        } else {
          const contentType = editorResponse.headers.get('content-type') ?? '';
          if (contentType.toLowerCase().includes('application/json')) {
            const payload = (await editorResponse.json()) as EditorStatusPayload & {
              error?: string;
            };
            if (!active) return;

            if (editorResponse.ok) {
              const initialRows = Array.isArray(payload.socials)
                ? toRows(payload.socials)
                : [];
              setRows(initialRows);
              setSavedJson(serializeRows(initialRows));
              setMissingConfig(
                Array.isArray(payload.missing) ? payload.missing : [],
              );
              setAuthEmail(
                typeof payload.email === 'string' ? payload.email : null,
              );
              setDataSource(payload.source ?? null);
              setDevMode(Boolean(payload.devMode));
              setLiveMode(payload.configured ? 'ready' : 'missing');
              setLoading(false);
              return;
            }

            editorApiError =
              payload.error ??
              `Editor API returned HTTP ${editorResponse.status}.`;
          }
        }
      } catch {
        if (!active || controller.signal.aborted) return;
      }

      // Fallback to read-only list so existing links remain visible.
      for (const fallbackUrl of ['/api/socials']) {
        try {
          const response = await fetch(fallbackUrl, {
            cache: 'no-cache',
            signal: controller.signal,
          });
          const contentType = response.headers.get('content-type') ?? '';
          if (
            response.ok &&
            contentType.toLowerCase().includes('application/json')
          ) {
            const data: unknown = await response.json();
            if (!active) return;
            if (Array.isArray(data)) {
              const initialRows = toRows(data);
              setRows(initialRows);
              setSavedJson(serializeRows(initialRows));
              setDataSource('static');
              break;
            }
          }
        } catch {
          if (!active || controller.signal.aborted) return;
        }
      }

      if (active) {
        if (editorApiError) {
          setLiveMode('error');
          setSaveState({ kind: 'error', message: editorApiError });
        } else {
          setLiveMode('local');
        }
        setLoading(false);
      }
    }

    void loadInitial();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const json = useMemo(() => serializeRows(rows), [rows]);
  const hasUnsavedChanges = !loading && json !== savedJson;

  const addRow = () => {
    setSaveState({ kind: 'idle' });
    setRows((prev) => [
      ...prev,
      { id: nextRowId(), type: 'facebook', url: '', label: '' },
    ]);
  };

  const removeRow = (index: number) => {
    setSaveState({ kind: 'idle' });
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const updateRow = (index: number, patch: Partial<Omit<Row, 'id'>>) => {
    setSaveState({ kind: 'idle' });
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  };

  const moveRow = (index: number, dir: -1 | 1) => {
    setSaveState({ kind: 'idle' });
    setRows((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const saveLive = useCallback(async () => {
    if (saveState.kind === 'saving') return;

    const validation = validateSocialsPayload(
      rows.map(({ type, url, label }) => ({ type, url, label })),
    );
    if (!validation.ok) {
      setSaveState({ kind: 'error', message: validation.error });
      return;
    }

    setSaveState({ kind: 'saving' });

    try {
      const response = await fetch('/editor/api/socials', {
        method: 'PUT',
        credentials: 'same-origin',
        redirect: 'manual',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ socials: validation.items }),
      });

      if (response.type === 'opaqueredirect' || response.status === 302) {
        setSaveState({
          kind: 'error',
          message:
            'Cloudflare Access session expired. Reload the page to sign in again.',
        });
        return;
      }

      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.toLowerCase().includes('application/json')) {
        setSaveState({
          kind: 'error',
          message:
            liveMode === 'local'
              ? 'Save live requires the Cloudflare Worker API. Use Copy or Download instead.'
              : 'Unexpected response from server. Reload the page and try again.',
        });
        return;
      }

      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        savedAt?: string;
        socials?: unknown[];
      };

      if (!response.ok || !payload.ok) {
        setSaveState({
          kind: 'error',
          message: payload.error ?? `Save failed (HTTP ${response.status}).`,
        });
        return;
      }

      const syncedRows = Array.isArray(payload.socials)
        ? toRows(payload.socials)
        : rows;
      const syncedJson = serializeRows(syncedRows);
      setRows(syncedRows);
      setSavedJson(syncedJson);
      setDataSource('kv');
      setLiveMode('ready');
      setSaveState({
        kind: 'saved',
        message: payload.savedAt
          ? `Saved live at ${formatTime(payload.savedAt)}`
          : 'Saved live',
      });
    } catch {
      setSaveState({
        kind: 'error',
        message: 'Network error while saving. Check your connection and retry.',
      });
    }
  }, [liveMode, rows, saveState.kind]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (liveMode === 'ready') {
          void saveLive();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [liveMode, saveLive]);

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const downloadJson = () => {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'socials.json';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="editor-root">
      <div className="editor-shell">
        <header className="editor-head">
          <p className="editor-kicker">墨 · SOCIAL EDITOR</p>
          <h1>Social links</h1>
          <p className="editor-note">
            Pick a type, paste a link, and click <code>Save live</code> to update
            the live site immediately. You can still copy or download{' '}
            <code>socials.json</code> anytime as a backup.
          </p>

          <div className={`editor-status status-${liveMode}`}>
            <span className="editor-status-dot" aria-hidden="true" />
            <span>
              {liveMode === 'checking'
                ? 'Checking live storage…'
                : liveMode === 'ready'
                  ? devMode
                    ? `Local dev · Miniflare KV${dataSource === 'kv' ? ' active' : ' (static seed)'}`
                    : `Live sync ready${dataSource === 'kv' ? ' · KV active' : ' · static seed'}${authEmail ? ` · ${authEmail}` : ''}`
                  : liveMode === 'missing'
                    ? `Cloudflare Worker missing: ${missingConfig.join(', ')}`
                    : liveMode === 'error'
                      ? 'Live sync unavailable · see error below'
                      : 'Static fallback mode · Use Copy or Download'}
            </span>
            {hasUnsavedChanges ? (
              <em className="editor-dirty">Unsaved changes</em>
            ) : null}
          </div>
        </header>

        <div className="editor-rows">
          {loading ? (
            <p className="editor-empty">Loading current links…</p>
          ) : rows.length === 0 ? (
            <p className="editor-empty">
              No links yet. Add your first one below.
            </p>
          ) : null}

          {rows.map((row, index) => (
            <div className="editor-row" key={row.id}>
              <span className="editor-row-icon" aria-hidden="true">
                {socialIconFor(row.type)}
              </span>
              <select
                aria-label="Link type"
                value={row.type}
                onChange={(event) =>
                  updateRow(index, { type: event.target.value as SocialType })
                }
              >
                {catalog.map((entry) => (
                  <option key={entry.type} value={entry.type}>
                    {entry.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                aria-label="Link URL"
                placeholder={placeholderFor(row.type)}
                value={row.url}
                onChange={(event) =>
                  updateRow(index, { url: event.target.value })
                }
              />
              <input
                type="text"
                aria-label="Display label (optional)"
                placeholder={`Label · ${defaultLabelFor(row.type)}`}
                value={row.label}
                onChange={(event) =>
                  updateRow(index, { label: event.target.value })
                }
              />
              <div className="editor-row-actions">
                <button
                  type="button"
                  onClick={() => moveRow(index, -1)}
                  aria-label="Move up"
                  disabled={index === 0}
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => moveRow(index, 1)}
                  aria-label="Move down"
                  disabled={index === rows.length - 1}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="editor-remove"
                  onClick={() => removeRow(index)}
                  aria-label="Remove link"
                >
                  ✕
                </button>
              </div>
            </div>
          ))}

          <button type="button" className="editor-add" onClick={addRow}>
            + Add link
          </button>
        </div>

        <section className="editor-output">
          <div className="editor-output-head">
            <p>socials.json</p>
            <div className="editor-output-actions">
              <button
                type="button"
                className="editor-save-primary"
                onClick={() => void saveLive()}
                disabled={
                  saveState.kind === 'saving' ||
                  loading ||
                  liveMode === 'local'
                }
              >
                {saveState.kind === 'saving' ? 'Saving…' : 'Save live'}
              </button>
              <button type="button" onClick={() => void copyJson()}>
                {copied ? 'Copied ✓' : 'Copy'}
              </button>
              <button type="button" onClick={downloadJson}>
                Download
              </button>
            </div>
          </div>

          {saveState.kind === 'saved' || saveState.kind === 'error' ? (
            <div
              className={`editor-feedback feedback-${saveState.kind}`}
              role={saveState.kind === 'error' ? 'alert' : 'status'}
            >
              <span>{saveState.message}</span>
              {saveState.kind === 'saved' ? (
                <a
                  href="/"
                  target="_blank"
                  rel="noreferrer"
                  className="editor-live-link"
                >
                  View live ↗
                </a>
              ) : null}
            </div>
          ) : null}

          <pre>{json}</pre>
        </section>
      </div>
    </main>
  );
}
