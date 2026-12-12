import { useState, useEffect } from 'react'
import { supabase } from './supabase'

const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.1-flash-lite']

function daysLeft(expiry) {
  const today = new Date()
  const end = new Date(expiry)
  return Math.ceil((end - today) / (1000 * 60 * 60 * 24))
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result.split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

async function askGemini(parts, wantJson) {
  const body = { contents: [{ parts }] }
  if (wantJson) body.generationConfig = { responseMimeType: 'application/json' }
  let lastError = 'unknown error'
  for (const model of MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const url =
        'https://generativelanguage.googleapis.com/v1beta/models/' +
        model +
        ':generateContent?key=' +
        import.meta.env.VITE_GEMINI_API_KEY
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (res.ok) {
        return data.candidates[0].content.parts.map((p) => p.text || '').join('')
      }
      lastError = data.error?.message || 'unknown error'
      await new Promise((r) => setTimeout(r, 1500))
    }
  }
  throw new Error(lastError)
}

function App() {
  const [items, setItems] = useState([])
  const [name, setName] = useState('')
  const [category, setCategory] = useState('Food')
  const [expiry, setExpiry] = useState('')
  const [photo, setPhoto] = useState(null)
  const [scanMessage, setScanMessage] = useState('')
  const [recipe, setRecipe] = useState('')
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')
  const [emailStatus, setEmailStatus] = useState('')

  async function loadItems() {
    const { data, error } = await supabase.from('items').select('*')
    if (error) {
      setError('Database error: ' + error.message)
      return
    }
    setError('')
    setItems(
      data.map((row) => ({
        id: row.id,
        name: row.name,
        category: row.category,
        expiry: row.expiry_date,
      }))
    )
  }

  useEffect(() => {
    loadItems()
  }, [])

  async function handlePhoto(e) {
    const file = e.target.files[0]
    if (!file) return
    setPhoto(URL.createObjectURL(file))
    setScanMessage('⏳ Reading your photo...')
    try {
      const base64 = await fileToBase64(file)
      const prompt =
        'Read this image of a product label, medicine strip or receipt. ' +
        'Return only JSON like {"name":"","category":"Food or Medicine","expiry_date":"YYYY-MM-DD"}. ' +
        'If you cannot read the expiry date, use null. No extra text.'
      const text = await askGemini(
        [{ text: prompt }, { inline_data: { mime_type: file.type || 'image/jpeg', data: base64 } }],
        true
      )
      const result = JSON.parse(text)
      if (result.name) setName(result.name)
      if (result.category === 'Food' || result.category === 'Medicine') setCategory(result.category)
      if (result.expiry_date) {
        setExpiry(result.expiry_date)
        setScanMessage('✅ Done! Check the details below, then click Add.')
      } else {
        setScanMessage("⚠️ Couldn't read the expiry date. Please type it below, then click Add.")
      }
    } catch (err) {
      setScanMessage('❌ AI error: ' + err.message + '. Please enter the item manually.')
    }
  }

  async function addItem() {
    if (!name || !expiry) return
    const { error } = await supabase
      .from('items')
      .insert({ name, category, expiry_date: expiry })
    if (error) {
      setError('Could not save: ' + error.message)
      return
    }
    setName('')
    setExpiry('')
    loadItems()
  }

  async function deleteItem(id) {
    const { error } = await supabase.from('items').delete().eq('id', id)
    if (error) {
      setError('Could not delete: ' + error.message)
      return
    }
    loadItems()
  }

  const sorted = [...items].sort((a, b) => new Date(a.expiry) - new Date(b.expiry))
  const expiringSoon = sorted.filter((item) => {
    const d = daysLeft(item.expiry)
    return d >= 0 && d <= 3
  })

  async function getRecipe() {
    const foods = expiringSoon.filter((item) => item.category === 'Food')
    if (foods.length === 0) {
      setRecipe('No food is expiring in the next 3 days. Nothing to cook urgently! 🎉')
      return
    }
    const names = foods.map((item) => item.name).join(', ')
    setRecipe('⏳ Thinking of a recipe...')
    try {
      const text = await askGemini(
        [
          {
            text:
              'Suggest one quick, simple recipe using these ingredients that will expire soon: ' +
              names +
              '. Give a recipe name, then short numbered steps. Keep it under 8 lines. Plain text only.',
          },
        ],
        false
      )
      setRecipe(text)
    } catch (err) {
      setRecipe('❌ Could not get a recipe: ' + err.message)
    }
  }

  async function sendReminder() {
    if (!email) {
      setEmailStatus('⚠️ Please type your email first.')
      return
    }
    if (expiringSoon.length === 0) {
      setEmailStatus('✅ Nothing is expiring in the next 3 days. No reminder needed!')
      return
    }
    const lines = expiringSoon
      .map((item) => '- ' + item.name + ' (' + item.category + '): ' + daysLeft(item.expiry) + ' days left')
      .join('\n')
    const message =
      'These items expire within 3 days:\n\n' + lines + '\n\nUse them soon so nothing is wasted!'
    setEmailStatus('⏳ Sending email...')
    try {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: import.meta.env.VITE_EMAILJS_SERVICE_ID,
          template_id: import.meta.env.VITE_EMAILJS_TEMPLATE_ID,
          user_id: import.meta.env.VITE_EMAILJS_PUBLIC_KEY,
          template_params: { to_email: email, message },
        }),
      })
      if (!res.ok) {
        const text = await res.text()
        setEmailStatus('❌ Email failed: ' + text)
        return
      }
      setEmailStatus('✅ Reminder sent! Check your inbox (and spam folder).')
    } catch (err) {
      setEmailStatus('❌ Email failed: ' + err.message)
    }
  }

  return (
    <div className="app">
      <div className="header">
        <h1>🥗 PantryGuard</h1>
        <p>Scan it. Track it. Never waste it.</p>
      </div>

      {error && <div className="banner warn">{error}</div>}

      {expiringSoon.length > 0 ? (
        <div className="banner warn">
          <b>⚠️ Expiring soon!</b>
          {expiringSoon.map((item) => (
            <div key={item.id}>
              {item.name}: {daysLeft(item.expiry)} days left
            </div>
          ))}
        </div>
      ) : (
        <div className="banner ok">✅ Nothing expiring in the next 3 days</div>
      )}

      <div className="box">
        <button className="btn full" onClick={getRecipe}>🍳 Get a quick recipe</button>
        {recipe && <div className="recipe">{recipe}</div>}
      </div>

      <div className="box">
        <h3>📧 Email me a reminder</h3>
        <div className="form">
          <input
            type="email"
            placeholder="Your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button className="btn" onClick={sendReminder}>Send reminder</button>
        </div>
        {emailStatus && <p>{emailStatus}</p>}
      </div>

      <div className="box">
        <h3>📷 Scan a receipt or expiry label</h3>
        <input type="file" accept="image/*" onChange={handlePhoto} />
        {photo && (
          <div>
            <img className="preview" src={photo} alt="preview" />
            <p>{scanMessage}</p>
          </div>
        )}
      </div>

      <div className="box">
        <h3>➕ Add an item</h3>
        <div className="form">
          <input placeholder="Item name" value={name} onChange={(e) => setName(e.target.value)} />
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option>Food</option>
            <option>Medicine</option>
          </select>
          <input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
          <button className="btn" onClick={addItem}>Add</button>
        </div>
      </div>

      {sorted.map((item) => {
        const d = daysLeft(item.expiry)
        const color = d < 0 ? '#ced4da' : d <= 3 ? '#ff8787' : d <= 7 ? '#ffd166' : '#8ce99a'
        return (
          <div key={item.id} className="item" style={{ background: color }}>
            <div>
              <b>{item.category === 'Medicine' ? '💊' : '🍎'} {item.name}</b>
              <br />
              <small>
                {item.expiry} · {d < 0 ? 'Expired' : d + ' days left'}
              </small>
            </div>
            <button className="btn small" onClick={() => deleteItem(item.id)}>Delete</button>
          </div>
        )
      })}
    </div>
  )
}

export default App
