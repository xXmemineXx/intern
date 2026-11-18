import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from '@/components/layouts/layout'
import Dashboard from '@/components/pages/dashboard'
import History from '@/components/pages/history'
import Permit from '@/components/pages/permit'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="history" element={<History />} />
        <Route path="permit" element={<Permit />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}