import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from '@/components/layouts/layout'
import Dashboard from '@/components/pages/dashboard'
import Permit from '@/components/pages/permit'
import Activity from '@/components/pages/activity'
import User from '@/components/pages/user'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="permit" element={<Permit />} />
        <Route path="activity" element={<Activity />} />
        <Route path="profile" element={<User/>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}