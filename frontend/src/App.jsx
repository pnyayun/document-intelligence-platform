import { Navigate, Route, Routes } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import AskPage from './pages/AskPage'
import HistoryPage from './pages/HistoryPage'
import LibraryPage from './pages/LibraryPage'

export default function App() {
  return (
    <div className="flex h-full flex-col md:flex-row">
      <Sidebar />
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <Routes>
          <Route path="/" element={<AskPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  )
}
