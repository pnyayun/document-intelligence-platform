import { useCallback, useRef, useState } from 'react'
import { errorMessage } from '../api/client'
import { uploadDocument } from '../api/documents'
import { fileExtension } from '../lib/format'

/**
 * Validates and uploads files one at a time, tracking each file's progress.
 * `onUploaded` receives the created document.
 */
export function useUploadQueue({ supportedExtensions, maxUploadMb, collectionId, onUploaded }) {
  const [items, setItems] = useState([])
  const chain = useRef(Promise.resolve())

  const update = useCallback(
    (id, changes) => setItems((list) => list.map((item) => (item.id === id ? { ...item, ...changes } : item))),
    [],
  )

  const validate = useCallback(
    (file) => {
      const ext = fileExtension(file.name)
      if (supportedExtensions && !supportedExtensions.includes(ext)) {
        return `.${ext || '?'} files can't be read. Use ${supportedExtensions.join(', ')}.`
      }
      if (maxUploadMb && file.size > maxUploadMb * 1024 * 1024) {
        return `This file is over the ${maxUploadMb} MB limit.`
      }
      return null
    },
    [supportedExtensions, maxUploadMb],
  )

  const add = useCallback(
    (files) => {
      for (const file of files) {
        const id = crypto.randomUUID()
        const problem = validate(file)
        setItems((list) => [
          ...list,
          { id, name: file.name, size: file.size, progress: 0, status: problem ? 'error' : 'queued', error: problem },
        ])
        if (problem) continue

        chain.current = chain.current.then(async () => {
          update(id, { status: 'uploading' })
          try {
            const document = await uploadDocument(file, { collectionId, onProgress: (progress) => update(id, { progress }) })
            update(id, { status: 'done', progress: 1 })
            onUploaded(document)
          } catch (error) {
            update(id, { status: 'error', error: errorMessage(error, 'The upload failed. Try again.') })
          }
        })
      }
    },
    [validate, update, collectionId, onUploaded],
  )

  const clearFinished = useCallback(
    () => setItems((list) => list.filter((item) => item.status === 'queued' || item.status === 'uploading')),
    [],
  )

  return { items, add, clearFinished }
}
