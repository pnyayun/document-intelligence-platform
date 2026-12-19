import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Download, PanelLeft } from 'lucide-react'
import { errorMessage } from '../api/client'
import {
  createConversation,
  deleteConversation,
  getConversation,
  listConversations,
  rateMessage,
  renameConversation,
  streamMessage,
} from '../api/conversations'
import { listCollections, listDocuments } from '../api/documents'
import Notice from '../components/Notice'
import Spinner from '../components/Spinner'
import Composer from '../components/chat/Composer'
import ConversationList from '../components/chat/ConversationList'
import { AssistantMessage, UserMessage } from '../components/chat/MessageView'
import ScopePicker from '../components/chat/ScopePicker'
import SourceList from '../components/chat/SourceList'
import { useAuth } from '../hooks/useAuth'
import { useResource } from '../hooks/useResource'
import { exportChatAsMarkdown } from '../lib/exportChat'
import { parseScope, scopeLabel, scopeValue } from '../lib/scope'

const loadLibrary = () =>
  Promise.all([listDocuments(), listCollections()]).then(([documents, collections]) => ({ documents, collections }))

const SUGGESTIONS = [
  'Summarise the key points of this document',
  'What deadlines or dates are mentioned?',
  'List any costs, fees or amounts',
]

function Welcome({ libraryEmpty, onPick }) {
  if (libraryEmpty) {
    return (
      <div className="mx-auto max-w-md pt-24 text-center">
        <h2 className="font-serif text-[24px] font-semibold">Your library is empty</h2>
        <p className="mt-2 text-ink-muted">Upload documents first. Answers only come from what you upload.</p>
        <Link to="/library" className="btn btn-primary mt-5">Open library</Link>
      </div>
    )
  }
  return (
    <div className="mx-auto max-w-xl pt-20 text-center">
      <h2 className="font-serif text-[28px] font-semibold tracking-tight">What do you want to know?</h2>
      <p className="mt-2 text-ink-muted">
        Every answer cites the passages it used. Click a number to read the source.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((text) => (
          <button key={text} type="button" onClick={() => onPick(text)} className="btn btn-secondary rounded-full">
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function ChatPage() {
  const { user } = useAuth()
  const { conversationId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const conversations = useResource(listConversations)
  const library = useResource(loadLibrary)
  const [chat, setChat] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [streaming, setStreaming] = useState(false)
  const [selection, setSelection] = useState({ messageId: null, source: null })
  const [scope, setScope] = useState(() =>
    scopeValue({ documentId: searchParams.get('document'), collectionId: searchParams.get('collection') }),
  )
  const [listOpen, setListOpen] = useState(false)
  const abortRef = useRef(null)
  const bottomRef = useRef(null)

  // The chat on screen is the loaded one only if it matches the URL.
  const current = conversationId && chat?.id === conversationId ? chat : null
  const loading = Boolean(conversationId) && !current && !loadError

  useEffect(() => {
    if (!conversationId || chat?.id === conversationId) return
    let active = true
    getConversation(conversationId)
      .then((loaded) => {
        if (!active) return
        setChat(loaded)
        setLoadError(null)
        setSelection({ messageId: null, source: null })
      })
      .catch((error) => active && setLoadError(errorMessage(error, 'This chat could not be opened.')))
    return () => {
      active = false
    }
  }, [conversationId, chat?.id])

  const messageCount = current?.messages.length ?? 0
  const lastLength = current?.messages.at(-1)?.content.length ?? 0
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [messageCount, lastLength])

  const { setData: setConversations } = conversations
  const updateChat = useCallback(
    (id, update) => setChat((existing) => (existing?.id === id ? update(existing) : existing)),
    [],
  )
  const updateDraft = useCallback(
    (id, changes) =>
      updateChat(id, (c) => ({
        ...c,
        messages: c.messages.map((m) => (m.id === 'draft' ? { ...m, ...(typeof changes === 'function' ? changes(m) : changes) } : m)),
      })),
    [updateChat],
  )

  const send = async (content) => {
    let target = current
    if (!target) {
      try {
        target = { ...(await createConversation(parseScope(scope))), messages: [] }
      } catch (error) {
        setLoadError(errorMessage(error, 'The chat could not be started.'))
        return
      }
      setChat(target)
      setConversations((list) => [target, ...(list ?? [])])
      navigate(`/chat/${target.id}`)
    }

    const id = target.id
    updateChat(id, (c) => ({
      ...c,
      messages: [
        ...c.messages,
        { id: `local-${Date.now()}`, role: 'user', content },
        { id: 'draft', role: 'assistant', content: '', sources: [], streaming: true },
      ],
    }))
    setSelection({ messageId: 'draft', source: null })
    setStreaming(true)
    const controller = new AbortController()
    abortRef.current = controller

    try {
      await streamMessage(
        id,
        content,
        (event) => {
          if (event.type === 'sources') updateDraft(id, { sources: event.sources })
          if (event.type === 'token') updateDraft(id, (m) => ({ content: m.content + event.text }))
          if (event.type === 'error') updateDraft(id, { streaming: false, error: event.message })
          if (event.type === 'done') {
            updateChat(id, (c) => ({
              ...c,
              title: event.conversation.title,
              messages: c.messages.map((m) => (m.id === 'draft' ? event.message : m)),
            }))
            setSelection({ messageId: event.message.id, source: null })
            setConversations((list) => [
              { ...event.conversation },
              ...(list ?? []).filter((item) => item.id !== id),
            ])
          }
        },
        controller.signal,
      )
    } catch (error) {
      if (error.name === 'AbortError') updateDraft(id, { streaming: false })
      else updateDraft(id, { streaming: false, error: "Can't reach the server. Check that the backend is running." })
    } finally {
      setStreaming(false)
      abortRef.current = null
    }
  }

  const rate = async (message, value) => {
    updateChat(current.id, (c) => ({
      ...c,
      messages: c.messages.map((m) => (m.id === message.id ? { ...m, feedback: value || null } : m)),
    }))
    await rateMessage(current.id, message.id, value).catch(() => {})
  }

  const rename = async (id, title) => {
    const updated = await renameConversation(id, title)
    setConversations((list) => list.map((item) => (item.id === id ? { ...item, title: updated.title } : item)))
    updateChat(id, (c) => ({ ...c, title: updated.title }))
  }

  const remove = async (id) => {
    await deleteConversation(id)
    setConversations((list) => list.filter((item) => item.id !== id))
    if (id === conversationId) navigate('/chat')
  }

  const startNew = () => {
    setListOpen(false)
    navigate('/chat')
  }

  const messages = current?.messages ?? []
  const lastAnswer = [...messages].reverse().find((m) => m.role === 'assistant' && m.sources?.length)
  const selected = messages.find((m) => m.id === selection.messageId) ?? lastAnswer
  const docs = library.data?.documents ?? []

  return (
    <div className="flex h-full">
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-72 border-r border-line bg-surface lg:static lg:z-auto lg:block ${listOpen ? 'block' : 'hidden'}`}
      >
        <ConversationList conversations={conversations.data ?? []} onNew={startNew} onRename={rename} onDelete={remove} />
      </aside>
      {listOpen && <div className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setListOpen(false)} />}

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3 lg:px-6">
          <button type="button" className="icon-btn lg:hidden" onClick={() => setListOpen(true)}>
            <PanelLeft size={18} aria-hidden /><span className="sr-only">Show chats</span>
          </button>
          <h1 className="min-w-0 flex-1 truncate text-[15px] font-semibold">{current?.title ?? 'New chat'}</h1>
          {library.data && (
            current ? (
              <span className="hidden truncate rounded-full bg-panel px-3 py-1 text-[12px] text-ink-muted sm:inline">
                Searching: {scopeLabel(current, library.data)}
              </span>
            ) : (
              <ScopePicker library={library.data} value={scope} onChange={setScope} />
            )
          )}
          {current && messages.length > 0 && (
            <button type="button" className="icon-btn" title="Export as Markdown" onClick={() => exportChatAsMarkdown(current)}>
              <Download size={16} aria-hidden /><span className="sr-only">Export as Markdown</span>
            </button>
          )}
        </header>

        <div className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="relative flex-1 overflow-y-auto">
              <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 lg:px-8">
                {loadError && <Notice onDismiss={() => setLoadError(null)}>{loadError}</Notice>}
                {loading && <Spinner label="Opening chat" />}
                {!conversationId && library.data && (
                  <Welcome libraryEmpty={docs.length === 0} onPick={send} />
                )}
                {messages.map((message) =>
                  message.role === 'user' ? (
                    <UserMessage key={message.id} message={message} userName={user.name} />
                  ) : (
                    <AssistantMessage
                      key={message.id}
                      message={message}
                      selected={message.id === selected?.id}
                      activeSource={selection.source}
                      onCite={(source) => setSelection({ messageId: message.id, source })}
                      onSelect={() => setSelection({ messageId: message.id, source: null })}
                      onRate={message.id !== 'draft' && !message.error ? (value) => rate(message, value) : null}
                    />
                  ),
                )}
                <div ref={bottomRef} />
              </div>
            </div>

            <div className="px-4 pb-5 lg:px-8">
              <div className="mx-auto max-w-3xl">
                <Composer
                  onSubmit={send}
                  onStop={() => abortRef.current?.abort()}
                  streaming={streaming}
                  disabled={docs.length === 0 || loading}
                  placeholder={docs.length === 0 ? 'Upload a document to start asking' : 'Ask a question about your documents'}
                />
                <p className="mt-2 text-center text-[12px] text-ink-faint">
                  Answers come only from your documents. Check the cited passages for anything important.
                </p>
              </div>
            </div>
          </div>

          <aside aria-label="Sources" className="relative hidden w-[380px] shrink-0 overflow-y-auto border-l border-line bg-panel/60 p-4 xl:block">
            <h2 className="px-1 text-[13px] font-semibold">Sources</h2>
            {selected?.sources?.length ? (
              <div className="mt-3">
                <SourceList
                  sources={selected.sources}
                  activeSource={selected.id === selection.messageId ? selection.source : null}
                  onSelect={(source) => setSelection({ messageId: selected.id, source })}
                />
              </div>
            ) : (
              <p className="mt-1 px-1 text-[13px] text-ink-muted">The passages behind an answer are listed here.</p>
            )}
          </aside>
        </div>
      </section>
    </div>
  )
}
