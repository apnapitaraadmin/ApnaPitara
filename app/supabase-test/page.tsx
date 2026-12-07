
'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'

export default function SupabaseTest() {
  const [status, setStatus] = useState('Checking connection...')

  useEffect(() => {
    async function testConnection() {
      const { error } = await supabase
        .from('sellers')
        .select('id')
        .limit(1)

      if (error?.code === '42P01') {
        setStatus('Connected! Sellers table is not created yet.')
      } else if (error) {
        setStatus('Error: ' + error.message)
      } else {
        setStatus('Connected successfully!')
      }
    }

    testConnection()
  }, [])

  return (
    <main style={{ padding: 30 }}>
      <h1>Apna Pitara - Database Test</h1>
      <p>{status}</p>
    </main>
  )
}
