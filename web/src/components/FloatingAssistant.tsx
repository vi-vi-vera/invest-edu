import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Bot, Grip, Send, X } from 'lucide-react';
import { apiFetch } from '../api/request';
import { ASSISTANT_ASK_EVENT, type AssistantAskDetail } from '../constants/assistant';



interface Offset {
  right: number;
  bottom: number;
}

interface Bubble {
  id: number;
  from: 'user' | 'assistant';
  text: string;
  kind?: string;
  citation?: string;
}

interface AnswerResponse {
  answer_type: string;
  content: string;
  citations: string[];
  ai_generated: boolean;
  disclaimer: string;
  retrieved: boolean;
}

const ERROR_NOTE = '请求失败，请稍后再试。';


const POSITION_KEY = 'invest-edu.assistant-position';
const DEFAULT_OFFSET: Offset = { right: 24, bottom: 88 };

function readPosition(): Offset {
  const raw = window.localStorage.getItem(POSITION_KEY);
  if (!raw) return DEFAULT_OFFSET;
  const parsed = JSON.parse(raw) as Offset;
  return Number.isFinite(parsed.right) && Number.isFinite(parsed.bottom) ? parsed : DEFAULT_OFFSET;
}

export default function FloatingAssistant() {
  const [open, setOpen] = useState(false);
  const [offset, setOffset] = useState<Offset>(readPosition);
  const [draft, setDraft] = useState('');
  const [bubbles, setBubbles] = useState<Bubble[]>([
    { id: 1, from: 'assistant', text: '我是投教助教，只讲概念、数据口径与课程方法。' },
  ]);
  const [sending, setSending] = useState(false);

  const dragRef = useRef<{ startX: number; startY: number; origin: Offset; moved: boolean } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);


  useEffect(() => {
    const handleMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = drag.startX - event.clientX;
      const dy = drag.startY - event.clientY;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      const next = {
        right: Math.max(8, Math.min(window.innerWidth - 72, drag.origin.right + dx)),
        bottom: Math.max(8, Math.min(window.innerHeight - 72, drag.origin.bottom + dy)),
      };
      setOffset(next);
      window.localStorage.setItem(POSITION_KEY, JSON.stringify(next));
    };
    const handleUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, []);

  useEffect(() => {
    const handleAsk = (event: Event) => {
      const detail = (event as CustomEvent<AssistantAskDetail>).detail;
      const question = detail?.question?.trim();
      if (!question) return;
      setOpen(true);
      setDraft(question);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    };
    window.addEventListener(ASSISTANT_ASK_EVENT, handleAsk);
    return () => window.removeEventListener(ASSISTANT_ASK_EVENT, handleAsk);
  }, []);


  const startDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      origin: offset,
      moved: false,
    };
  };

  const toggleOpen = () => {
    if (dragRef.current?.moved) {
      dragRef.current = null;
      return;
    }
    setOpen((value) => !value);
  };

  const nudge = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const step = 16;
    const delta: Record<string, Offset> = {
      ArrowLeft: { right: offset.right + step, bottom: offset.bottom },
      ArrowRight: { right: offset.right - step, bottom: offset.bottom },
      ArrowUp: { right: offset.right, bottom: offset.bottom + step },
      ArrowDown: { right: offset.right, bottom: offset.bottom - step },
    };
    const next = delta[event.key];
    if (!next) return;
    event.preventDefault();
    const clamped = {
      right: Math.max(8, Math.min(window.innerWidth - 72, next.right)),
      bottom: Math.max(8, Math.min(window.innerHeight - 72, next.bottom)),
    };
    setOffset(clamped);
    window.localStorage.setItem(POSITION_KEY, JSON.stringify(clamped));
  };

    const send = async () => {
      const text = draft.trim();
      if (!text || sending) return;
      setBubbles((current) => [...current, { id: Date.now(), from: 'user', text }]);
      setDraft('');
      setSending(true);
      try {
        const answer = await apiFetch<AnswerResponse>('/assistant/ask', {
          method: 'POST',
          body: JSON.stringify({ question: text }),
        });
        setBubbles((current) => [
          ...current,
          {
            id: Date.now() + 1,
            from: 'assistant',
            text: answer.content,
            kind: answer.answer_type,
            citation: answer.citations.join('；'),
          },
        ]);
      } catch (err: unknown) {
        setBubbles((current) => [
          ...current,
          {
            id: Date.now() + 1,
            from: 'assistant',
            text: err instanceof Error ? err.message : ERROR_NOTE,
            kind: '请求失败',
          },
        ]);
      } finally {
        setSending(false);
      }
    };


  return (
    <>
      <button
        type="button"
        onPointerDown={startDrag}
        onClick={toggleOpen}
        onKeyDown={nudge}
        aria-label="打开投教助教对话浮层，可拖拽或用方向键调整位置"
        className="fixed z-50 flex h-14 w-14 cursor-grab items-center justify-center rounded-full bg-brand-teal text-white shadow-float transition-all duration-200 hover:bg-brand-mid hover:scale-105 active:cursor-grabbing active:scale-95"
        style={{ right: offset.right, bottom: offset.bottom }}
      >
        <Bot size={24} aria-hidden />
        <Grip size={12} className="absolute bottom-1 right-1 text-white/70" aria-hidden />
      </button>

      {open && (
        <section
          role="dialog"
          aria-label="投教助教对话浮层"
          className="fixed inset-x-3 bottom-3 z-50 flex max-h-[70vh] animate-fade-up flex-col overflow-hidden rounded-panel border border-white/70 bg-white/85 shadow-float backdrop-blur-xl sm:inset-x-auto sm:right-6 sm:bottom-24 sm:h-[480px] sm:w-[380px]"
        >
          <header className="flex items-center justify-between bg-topbar-gradient px-4 py-3 text-white">
            <span className="flex items-center gap-2 text-[16px] font-medium">
              <Bot size={18} aria-hidden />
              投教助教
            </span>
            <span className="flex items-center gap-3">
              <span className="rounded-md bg-white/20 px-2 py-0.5 text-[11px]">AI 生成</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="关闭对话浮层"
                className="cursor-pointer rounded-md p-1 text-white/90 transition-colors hover:bg-white/20"
              >
                <X size={18} aria-hidden />
              </button>
            </span>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {bubbles.map((bubble) => (
              <div
                key={bubble.id}
                className={`flex ${bubble.from === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-[14px] leading-6 ${
                    bubble.from === 'user'
                      ? 'bg-surface-soft text-ink-main'
                      : 'border border-line bg-white text-ink-main'
                  }`}
                >
                  {bubble.from === 'assistant' && (
                    <span className="mb-1 block text-[11px] font-medium text-brand-mid">
                      {bubble.kind ?? '方法论讲解'}
                    </span>
                  )}
                  {bubble.text}
                  {bubble.citation && (
                    <span className="mt-1 block text-[11px] text-ink-sub">
                      引用出处：{bubble.citation}
                    </span>
                  )}
                </div>
              </div>
            ))}
            <p className="text-[12px] leading-5 text-ink-sub">
              本回答由 AI 生成，不构成投资建议。引用出处：课程 / 数据页 / 已核对内容；回答自动进入留痕。
            </p>
          </div>

          <div className="border-t border-line bg-white/70 px-3 py-3">
            <div className="flex items-end gap-2">
              <input
                type="text"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    send();
                  }
                }}
                placeholder="输入消息，Enter 发送，Shift+Enter 换行"
                aria-label="向投教助教输入消息"
                className="field-input flex-1 text-[14px]"
                ref={inputRef}
              />
              <button
                type="button"
                onClick={send}
                aria-label="发送消息"
                className="inline-flex h-[46px] w-[46px] shrink-0 cursor-pointer items-center justify-center rounded-xl bg-brand-teal text-white transition-all duration-200 hover:bg-brand-mid active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!draft.trim() || sending}
              >
                <Send size={18} aria-hidden />
              </button>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
