import { useCallback, useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { errorMessage } from '../api/client'
import { deleteDocument, listDocuments } from '../api/documents'
import { getClientConfig } from '../api/system'
import Notice from '../components/Notice'
import PageHeader from '../components/PageHeader'
import Spinner from '../components/Spinner'
import DocumentTable from '../components/library/DocumentTable'
import UploadQueue from '../components/library/UploadQueue'
import { useResource } from '../hooks/useResource'
import { useUploadQueue } from '../hooks/useUploadQueue'
import { plural } from '../lib/format'

export default function LibraryPage() {
  const documents = useResource(listDocuments)
  const config = useResource(getClientConfig)
  const [error, setError] = useState(null)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef(null)

  const { setData: setDocuments } = documents
  const onUploaded = useCallback((doc) => setDocuments((docs) => [doc, ...(docs ?? [])]), [setDocuments])
  const uploads = useUploadQueue({
    supportedExtensions: config.data?.supported_extensions,
    maxUploadMb: config.data?.max_upload_mb,
    onUploaded,
  })

  const accept = config.data?.supported_extensions.map((ext) => `.${ext}`).join(',')
  const typesHint = config.data
    ? `${config.data.supported_extensions.join(', ').toUpperCase()}. Up to ${config.data.max_upload_mb} MB each.`
    : ''

  const chooseFiles = () => inputRef.current?.click()

  const handleDelete = async (id) => {
    try {
      await deleteDocument(id)
      setDocuments((docs) => docs.filter((doc) => doc.id !== id))
      return true
    } catch (err) {
      setError(errorMessage(err, 'The document could not be deleted. Try again.'))
      return false
    }
  }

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

  const docs = documents.data ?? []

  return (
    <div {...dropHandlers} className={`min-h-full ${dragging ? 'bg-accent-soft/40 outline-2 -outline-offset-8 outline-accent outline-dashed' : ''}`}>
      <PageHeader
        title="Library"
        description={documents.data && plural(docs.length, 'document')}
        actions={
          <button type="button" onClick={chooseFiles} className="btn btn-primary">
            <Upload size={14} aria-hidden /> Upload files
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

      <div className="mx-auto max-w-5xl space-y-4 px-6 py-6">
        {error && <Notice onDismiss={() => setError(null)}>{error}</Notice>}
        <UploadQueue items={uploads.items} onClear={uploads.clearFinished} />

        {documents.loading && <Spinner label="Loading documents" />}
        {documents.error && <Notice>{documents.error}</Notice>}

        {documents.data && docs.length === 0 && (
          <button
            type="button"
            onClick={chooseFiles}
            className="block w-full cursor-pointer rounded border border-dashed border-line-strong px-6 py-14 text-center hover:border-accent"
          >
            <span className="block text-[15px] font-medium">Drop files here, or choose files to upload</span>
            <span className="mt-1 block text-[13px] text-ink-muted">{typesHint}</span>
          </button>
        )}

        {docs.length > 0 && (
          <>
            <DocumentTable documents={docs} onDelete={handleDelete} />
            <p className="text-[12px] text-ink-faint">Drop files anywhere on this page to upload. {typesHint}</p>
          </>
        )}
      </div>
    </div>
  )
}
