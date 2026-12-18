import { useCallback, useMemo, useRef, useState } from 'react'
import { Search, Upload } from 'lucide-react'
import { errorMessage } from '../api/client'
import {
  createCollection,
  deleteCollection,
  deleteDocument,
  listCollections,
  listDocuments,
  moveDocument,
  renameCollection,
} from '../api/documents'
import { getClientConfig } from '../api/system'
import Notice from '../components/Notice'
import PageHeader from '../components/PageHeader'
import Spinner from '../components/Spinner'
import CollectionList from '../components/library/CollectionList'
import DocumentTable from '../components/library/DocumentTable'
import UploadQueue from '../components/library/UploadQueue'
import { useResource } from '../hooks/useResource'
import { useUploadQueue } from '../hooks/useUploadQueue'
import { formatBytes, plural } from '../lib/format'

const loadLibrary = () =>
  Promise.all([listDocuments(), listCollections()]).then(([documents, collections]) => ({ documents, collections }))

export default function LibraryPage() {
  const library = useResource(loadLibrary)
  const config = useResource(getClientConfig)
  const [selected, setSelected] = useState('all')
  const [query, setQuery] = useState('')
  const [error, setError] = useState(null)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef(null)

  const { setData: setLibrary } = library
  const documents = useMemo(() => library.data?.documents ?? [], [library.data])
  const collections = useMemo(() => library.data?.collections ?? [], [library.data])

  // Recount collections from the documents so moves and uploads stay in sync without a reload.
  const withCounts = (lib, docs) => ({
    documents: docs,
    collections: lib.collections.map((c) => ({ ...c, document_count: docs.filter((d) => d.collection_id === c.id).length })),
  })
  const changeDocuments = useCallback(
    (update) => setLibrary((lib) => withCounts(lib, update(lib.documents))),
    [setLibrary],
  )

  const collectionId = selected !== 'all' && selected !== 'none' ? selected : null
  const onUploaded = useCallback((doc) => changeDocuments((docs) => [doc, ...docs]), [changeDocuments])
  const uploads = useUploadQueue({
    supportedExtensions: config.data?.supported_extensions,
    maxUploadMb: config.data?.max_upload_mb,
    collectionId,
    onUploaded,
  })

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return documents.filter((doc) => {
      if (selected === 'none' && doc.collection_id) return false
      if (selected !== 'all' && selected !== 'none' && doc.collection_id !== selected) return false
      return !needle || doc.filename.toLowerCase().includes(needle)
    })
  }, [documents, selected, query])

  const counts = { all: documents.length, none: documents.filter((d) => !d.collection_id).length }
  const totalBytes = documents.reduce((sum, d) => sum + (d.size_bytes ?? 0), 0)
  const current = collections.find((c) => c.id === selected)
  const heading = current?.name ?? (selected === 'none' ? 'Unfiled' : 'All documents')

  const accept = config.data?.supported_extensions.map((ext) => `.${ext}`).join(',')
  const typesHint = config.data
    ? `${config.data.supported_extensions.join(', ').toUpperCase()}. Up to ${config.data.max_upload_mb} MB each.`
    : ''
  const chooseFiles = () => inputRef.current?.click()

  const attempt = async (action, fallback) => {
    try {
      await action()
      return null
    } catch (err) {
      const message = errorMessage(err, fallback)
      setError(message)
      return message
    }
  }

  const handleDelete = async (id) =>
    !(await attempt(async () => {
      await deleteDocument(id)
      changeDocuments((docs) => docs.filter((doc) => doc.id !== id))
    }, 'The document could not be deleted. Try again.'))

  const handleMove = (id, target) =>
    attempt(async () => {
      const updated = await moveDocument(id, target)
      changeDocuments((docs) => docs.map((doc) => (doc.id === id ? { ...doc, ...updated } : doc)))
    }, 'The document could not be moved.')

  const nameProblem = async (action) => {
    try {
      await action()
      return null
    } catch (err) {
      return errorMessage(err, 'That name could not be saved.')
    }
  }

  const handleCreate = (name) =>
    nameProblem(async () => {
      const created = await createCollection(name)
      setLibrary((lib) => ({ ...lib, collections: [...lib.collections, { ...created, document_count: 0 }] }))
      setSelected(created.id)
    })

  const handleRename = (id, name) =>
    nameProblem(async () => {
      const updated = await renameCollection(id, name)
      setLibrary((lib) => ({ ...lib, collections: lib.collections.map((c) => (c.id === id ? { ...c, name: updated.name } : c)) }))
    })

  const handleDeleteCollection = (id) =>
    attempt(async () => {
      await deleteCollection(id)
      setLibrary((lib) => ({
        documents: lib.documents.map((d) => (d.collection_id === id ? { ...d, collection_id: null } : d)),
        collections: lib.collections.filter((c) => c.id !== id),
      }))
      if (selected === id) setSelected('all')
    }, 'The collection could not be deleted.')

  const dropHandlers = {
    onDragOver: (event) => {
      if (![...event.dataTransfer.types].includes('Files')) return
      event.preventDefault()
      setDragging(true)
    },
    onDragLeave: (event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false)
    },
    onDrop: (event) => {
      event.preventDefault()
      setDragging(false)
      uploads.add([...event.dataTransfer.files])
    },
  }

  return (
    <div {...dropHandlers} className={`min-h-full ${dragging ? 'bg-accent-soft/40 outline-2 -outline-offset-8 outline-accent outline-dashed' : ''}`}>
      <PageHeader
        title="Library"
        description={library.data && `${plural(documents.length, 'document')}, ${formatBytes(totalBytes)} in total`}
        actions={
          <button type="button" onClick={chooseFiles} className="btn btn-primary">
            <Upload size={15} aria-hidden /> Upload files
          </button>
        }
      />
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={accept}
        className="hidden"
        onChange={(event) => {
          uploads.add([...event.target.files])
          event.target.value = ''
        }}
      />

      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-6 lg:flex-row">
        <aside className="lg:w-56 lg:shrink-0">
          {library.data && (
            <CollectionList
              collections={collections}
              counts={counts}
              selected={selected}
              onSelect={setSelected}
              onCreate={handleCreate}
              onRename={handleRename}
              onDelete={handleDeleteCollection}
            />
          )}
        </aside>

        <div className="min-w-0 flex-1 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="mr-auto text-[16px] font-semibold">{heading}</h2>
            <div className="relative w-full sm:w-64">
              <Search size={14} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint" />
              <label htmlFor="library-search" className="sr-only">Search documents</label>
              <input
                id="library-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name"
                className="field w-full pl-9"
              />
            </div>
          </div>

          {error && <Notice onDismiss={() => setError(null)}>{error}</Notice>}
          <UploadQueue items={uploads.items} onClear={uploads.clearFinished} />

          {library.loading && <Spinner label="Loading documents" />}
          {library.error && <Notice>{library.error}</Notice>}

          {library.data && visible.length === 0 && (
            query ? (
              <p className="py-10 text-center text-ink-muted">No documents match “{query}”.</p>
            ) : (
              <button
                type="button"
                onClick={chooseFiles}
                className="block w-full cursor-pointer rounded-xl border-2 border-dashed border-line-strong px-6 py-14 text-center hover:border-accent hover:bg-accent-soft/30"
              >
                <Upload size={22} aria-hidden className="mx-auto text-accent" />
                <span className="mt-3 block text-[15px] font-semibold">
                  {current ? `Add documents to ${current.name}` : 'Drop files here, or choose files to upload'}
                </span>
                <span className="mt-1 block text-[13px] text-ink-muted">{typesHint}</span>
              </button>
            )
          )}

          {visible.length > 0 && (
            <>
              <DocumentTable documents={visible} collections={collections} onMove={handleMove} onDelete={handleDelete} />
              <p className="text-[12px] text-ink-faint">
                Drop files anywhere on this page to upload{current ? ` into ${current.name}` : ''}. {typesHint}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
