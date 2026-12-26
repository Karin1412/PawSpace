import { useEffect, useRef, useState } from "react";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  FaPaw,
  FaPaperPlane,
  FaRobot,
  FaExternalLinkAlt,
  FaRedoAlt,
  FaPlus,
  FaPen,
  FaTrash,
  FaRegCommentDots,
} from "react-icons/fa";
import PageHeader from "../../components/common/PageHeader";
import { apiFetch } from "../../utils/apiFetch.js";
import "./paw-ai.css";

const suggestions = [
  "Mèo cần bao nhiêu khay cát?",
  "Chó cần đi dạo không?",
  "Mèo con ăn gì?",
  "Chó cần tiêm vaccine không?",
];

async function request(path, options) {
  const response = await apiFetch(path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null)
    throw new Error(data?.error || "Không thể kết nối máy chủ.");
  return data;
}

function SourceList({ sources }) {
  if (!Array.isArray(sources) || !sources.length) return null;
  return (
    <div className="paw-ai-sources">
      <strong>Nguồn tham khảo</strong>
      <ol>
        {sources.map((source, index) => {
          const match =
            typeof source === "string" &&
            source.match(/^(.*?)\s*\((https?:\/\/[^\s]+)\)$/);
          let url;
          if (match) {
            try {
              const parsed = new URL(match[2]);
              if (["https:", "http:"].includes(parsed.protocol))
                url = parsed.href;
            } catch {
              /* render as text */
            }
          }
          return (
            <li key={index}>
              <span>[S{index + 1}]</span>{" "}
              {url ? (
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {match[1]} <FaExternalLinkAlt aria-hidden="true" />
                </a>
              ) : (
                String(source)
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
function Answer({ turn }) {
  return (
    <article className="paw-ai-turn">
      <div className="paw-ai-user">
        <span>Bạn</span>
        <div>{turn.question}</div>
      </div>
      <div className="paw-ai-assistant">
        <div className="paw-ai-avatar">
          <FaPaw aria-hidden="true" />
        </div>
        <div className="paw-ai-answer">
          <strong>Paw AI</strong>
          <p>{turn.answer}</p>
          <SourceList sources={turn.sources} />
        </div>
      </div>
    </article>
  );
}

export default function PawAIPage() {
  const { data: user } = useQuery({ queryKey: ["authUser"] });
  // Reset component state on account change; the cache is also keyed by owner.
  return <PawAIChat key={user?._id || "unknown"} owner={user?._id} />;
}
const root = "/api/v2/ai/conversations";

function PawAIChat({ owner }) {
  const qc = useQueryClient();
  const key = ["paw-ai-conversations", owner];
  const list = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => request(root, { signal }),
    enabled: !!owner,
    retry: false,
  });
  const items = Array.isArray(list.data) ? list.data : [];
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const lock = useRef(false);
  const [dialog, setDialog] = useState(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [showList, setShowList] = useState(true);
  const active = items.find((c) => c._id === selected) || items[0];
  const disabled = busy || sending || !owner;
  async function change(method, id, body) {
    if (lock.current || disabled) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await request(root + (id ? "/" + id : ""), {
        method,
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      await qc.cancelQueries({ queryKey: key });
      qc.setQueryData(key, (old) => {
        const data = Array.isArray(old) ? old : [];
        if (method === "DELETE") return data.filter((c) => c._id !== id);
        if (method === "POST") return [result, ...data];
        return data.map((c) => (c._id === id ? result : c));
      });
      if (method === "POST") {
        setSelected(result._id);
        setShowList(false);
      }
      if (method === "DELETE") {
        qc.removeQueries({ queryKey: ["paw-ai-turns", owner, id] });
        if (active?._id === id) setSelected(null);
      }
      setDialog(null);
      qc.invalidateQueries({ queryKey: key });
    } catch (err) {
      setError(err.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <main className="hub paw-ai-page">
      <PageHeader
        title="Trợ lý Paw AI"
        description="Tra cứu kiến thức chăm sóc chó và mèo."
      />
      <button
        className="paw-ai-mobile-history"
        type="button"
        aria-expanded={showList}
        onClick={() => setShowList((v) => !v)}
      >
        <FaRegCommentDots /> Lịch sử trò chuyện
      </button>
      <div className="paw-ai-workspace">
        <aside
          className={"paw-ai-sidebar" + (showList ? " expanded" : "")}
          aria-label="Cuộc trò chuyện"
        >
          <button
            className="paw-ai-new"
            type="button"
            disabled={disabled || list.isError}
            onClick={() => change("POST")}
          >
            <FaPlus /> Trò chuyện mới
          </button>
          <h2>Lịch sử trò chuyện</h2>
          {list.isLoading && <p className="paw-ai-state">Đang tải…</p>}
          {list.isError && (
            <p className="paw-ai-error">
              Không tải được lịch sử.{" "}
              <button onClick={() => list.refetch()}>Thử lại</button>
            </p>
          )}
          {error && !dialog && (
            <p className="paw-ai-error" role="alert">
              {error}
            </p>
          )}
          {!list.isLoading && !list.isError && !items.length && (
            <p className="paw-ai-state">Chưa có cuộc trò chuyện.</p>
          )}
          <div className="paw-ai-conversations">
            {items.map((c) => (
              <div
                key={c._id}
                className={
                  "paw-ai-conversation" +
                  (active?._id === c._id ? " selected" : "")
                }
              >
                <button
                  className="paw-ai-select"
                  type="button"
                  aria-current={active?._id === c._id ? "true" : undefined}
                  disabled={disabled}
                  onClick={() => {
                    setSelected(c._id);
                    setShowList(false);
                  }}
                >
                  <FaRegCommentDots />
                  <span>
                    <strong title={c.title}>{c.title}</strong>
                    <small>
                      {c.lastActivity
                        ? new Date(c.lastActivity).toLocaleDateString("vi-VN")
                        : ""}
                    </small>
                  </span>
                </button>
                <div className="paw-ai-actions">
                  <button
                    type="button"
                    title="Đổi tên"
                    aria-label={"Đổi tên " + c.title}
                    disabled={disabled}
                    onClick={() => {
                      setTitle(c.title);
                      setError("");
                      setDialog({ kind: "rename", item: c });
                    }}
                  >
                    <FaPen />
                  </button>
                  <button
                    type="button"
                    title="Xóa cuộc trò chuyện"
                    aria-label={"Xóa " + c.title}
                    disabled={disabled}
                    onClick={() => {
                      setError("");
                      setDialog({ kind: "delete", item: c });
                    }}
                  >
                    <FaTrash />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </aside>
        {active ? (
          <ConversationChat
            key={active._id}
            owner={owner}
            conversation={active}
            listKey={key}
            setSending={setSending}
            blocked={busy}
          />
        ) : (
          <section className="paw-ai-card paw-ai-empty">
            <div className="paw-ai-welcome-icon">
              <FaPaw />
            </div>
            <h2>Bắt đầu trò chuyện cùng Paw AI</h2>
            <p>Hỏi về cách chăm sóc người bạn nhỏ của bạn.</p>
            <button
              className="paw-ai-new"
              type="button"
              disabled={disabled || list.isLoading || list.isError}
              onClick={() => change("POST")}
            >
              <FaPlus /> Trò chuyện mới
            </button>
          </section>
        )}
      </div>
      {dialog && (
        <div
          className="paw-ai-modal-shade"
          onClick={() => {
            if (!busy) setDialog(null);
          }}
        >
          <form
            className="paw-ai-modal"
            role="dialog"
            aria-modal="true"
            aria-label={
              dialog.kind === "rename"
                ? "Đổi tên cuộc trò chuyện"
                : "Xóa cuộc trò chuyện"
            }
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              change(
                dialog.kind === "rename" ? "PATCH" : "DELETE",
                dialog.item._id,
                dialog.kind === "rename" ? { title } : undefined,
              );
            }}
          >
            <h2>
              {dialog.kind === "rename"
                ? "Đổi tên cuộc trò chuyện"
                : "Xóa cuộc trò chuyện?"}
            </h2>
            {dialog.kind === "rename" ? (
              <input
                autoFocus
                value={title}
                required
                maxLength={100}
                onChange={(e) => setTitle(e.target.value)}
                aria-label="Tên cuộc trò chuyện"
              />
            ) : (
              <p>
                Toàn bộ tin nhắn trong “{dialog.item.title}” sẽ bị xóa và không
                thể khôi phục.
              </p>
            )}
            {error && (
              <p className="paw-ai-error" role="alert">
                {error}
              </p>
            )}
            <div className="paw-ai-modal-buttons">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDialog(null)}
              >
                Hủy
              </button>
              <button
                className={dialog.kind === "delete" ? "danger" : "primary"}
                disabled={busy || (dialog.kind === "rename" && !title.trim())}
              >
                {busy
                  ? "Đang xử lý…"
                  : dialog.kind === "rename"
                    ? "Lưu"
                    : "Xóa"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}

function ConversationChat({
  owner,
  conversation,
  listKey,
  setSending,
  blocked,
}) {
  const qc = useQueryClient();
  const historyKey = ["paw-ai-turns", owner, conversation._id];
  const path = root + "/" + conversation._id + "/turns";
  const history = useInfiniteQuery({
    queryKey: historyKey,
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) =>
      request(
        path + (pageParam ? "?before=" + encodeURIComponent(pageParam) : ""),
        { signal },
      ),
    getNextPageParam: (last) => last.nextCursor || undefined,
    retry: false,
  });
  const status = useQuery({
    queryKey: ["paw-ai-status", owner],
    queryFn: () => request("/api/v2/ai/status"),
    enabled: !!owner,
    retry: false,
    refetchInterval: 30000,
  });
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const pendingLock = useRef(false);
  const end = useRef(null);
  const log = useRef(null);
  const input = useRef(null);
  const turns = [
    ...(history.data?.pages || []).flatMap((page) => page.turns),
  ].reverse();
  const newest = turns.at(-1)?._id;
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [newest, pending, error]);
  async function older() {
    const el = log.current;
    const height = el?.scrollHeight || 0;
    await history.fetchNextPage();
    requestAnimationFrame(() => {
      if (el) el.scrollTop += el.scrollHeight - height;
    });
  }
  async function send(event, value = draft) {
    event?.preventDefault();
    const question = value.trim();
    if (
      !question ||
      question.length > 1500 ||
      pendingLock.current ||
      blocked ||
      !owner
    )
      return;
    pendingLock.current = true;
    setSending(true);
    setPending(question);
    setError("");
    setDraft(question);
    try {
      const turn = await request(path, {
        method: "POST",
        body: JSON.stringify({ question }),
      });
      await qc.cancelQueries({ queryKey: historyKey });
      qc.setQueryData(historyKey, (old) => {
        if (!old?.pages?.length)
          return {
            pages: [{ turns: [turn], nextCursor: null }],
            pageParams: [null],
          };
        return {
          ...old,
          pages: old.pages.map((page, i) =>
            i === 0
              ? {
                  ...page,
                  turns: [
                    turn,
                    ...page.turns.filter((t) => t._id !== turn._id),
                  ],
                }
              : page,
          ),
        };
      });
      setDraft("");
      qc.invalidateQueries({ queryKey: historyKey });
      qc.invalidateQueries({ queryKey: listKey });
    } catch (err) {
      setError(err.message);
    } finally {
      pendingLock.current = false;
      setSending(false);
      setPending("");
      input.current?.focus();
      status.refetch();
    }
  }

  const available = status.data?.available === true;
  const unavailable = status.isError || status.data?.available === false;
  return (
    <section className="paw-ai-card" aria-label="Hỏi đáp Paw AI">
      <header className="paw-ai-top">
        <div className="paw-ai-brand">
          <div className="paw-ai-avatar">
            <FaRobot aria-hidden="true" />
          </div>
          <div className="paw-ai-current">
            <strong title={conversation.title}>{conversation.title}</strong>
            <small>Trợ lý Paw AI</small>
          </div>
        </div>
        <button
          className="paw-ai-status"
          type="button"
          onClick={() => status.refetch()}
          disabled={status.isFetching}
          aria-label="Kiểm tra kết nối AI"
        >
          <span className={available ? "paw-ai-dot online" : "paw-ai-dot"} />
          {status.isFetching
            ? "Đang kiểm tra"
            : available
              ? "Sẵn sàng"
              : unavailable
                ? "Chưa kết nối"
                : "Đang kiểm tra"}
          <FaRedoAlt aria-hidden="true" />
        </button>
      </header>
      <div
        ref={log}
        className="paw-ai-log"
        role="log"
        aria-label="Lịch sử hỏi đáp"
        aria-live="polite"
      >
        {history.isLoading && <p className="paw-ai-state">Đang tải lịch sử…</p>}
        {history.isError && (
          <div className="paw-ai-error">
            Không tải được lịch sử.{" "}
            <button type="button" onClick={() => history.refetch()}>
              Thử lại
            </button>
          </div>
        )}
        {history.hasNextPage && (
          <button
            className="paw-ai-older"
            disabled={history.isFetchingNextPage || !!pending}
            onClick={older}
          >
            {history.isFetchingNextPage ? "Đang tải…" : "Xem tin nhắn cũ hơn"}
          </button>
        )}
        {!history.isLoading && !turns.length && !history.isError && (
          <div className="paw-ai-welcome">
            <div className="paw-ai-welcome-icon">
              <FaPaw aria-hidden="true" />
            </div>
            <h2>Bạn muốn tìm hiểu điều gì?</h2>
            <p>Đặt câu hỏi về dinh dưỡng, vệ sinh hoặc chăm sóc thú cưng.</p>
            <div className="paw-ai-suggestions">
              {suggestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={!!pending || blocked}
                  onClick={() => send(null, q)}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        {turns.map((turn) => (
          <Answer key={turn._id} turn={turn} />
        ))}
        {pending && (
          <article className="paw-ai-turn">
            <div className="paw-ai-user">
              <span>Bạn</span>
              <div>{pending}</div>
            </div>
            <div className="paw-ai-assistant">
              <div className="paw-ai-avatar">
                <FaPaw aria-hidden="true" />
              </div>
              <div className="paw-ai-answer">
                <strong>Paw AI</strong>
                <p>Đang tìm câu trả lời…</p>
              </div>
            </div>
          </article>
        )}
        <div ref={end} />
      </div>
      <div className="paw-ai-compose">
        {unavailable && (
          <p className="paw-ai-warning">
            AI Service chưa sẵn sàng. Hãy kiểm tra tiến trình FastAPI trên cổng
            8000.
          </p>
        )}
        {error && (
          <p className="paw-ai-error" role="alert">
            {error}
          </p>
        )}
        <form onSubmit={send}>
          <textarea
            ref={input}
            rows={2}
            maxLength={1500}
            value={draft}
            disabled={!!pending || blocked}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                send(e);
              }
            }}
            placeholder="Nhập câu hỏi về thú cưng…"
            aria-label="Câu hỏi"
          />
          <button
            type="submit"
            disabled={!draft.trim() || !!pending || !owner || blocked}
            className="paw-ai-send"
            aria-label="Gửi câu hỏi"
          >
            <FaPaperPlane aria-hidden="true" /> <span>Gửi</span>
          </button>
        </form>
        <div className="paw-ai-meta">
          <span>Thông tin tham khảo, không thay thế bác sĩ thú y.</span>
          <span>{draft.length}/1500</span>
        </div>
      </div>
    </section>
  );
}
