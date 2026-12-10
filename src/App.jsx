import { useState } from 'react'

function daysLeft(expiry) {
  const today = new Date()
  const end = new Date(expiry)
  return Math.ceil((end - today) / (1000 * 60 * 60 * 24))
}

function App() {
  const [items, setItems] = useState([
    { id: 1, name: 'Milk', category: 'Food', expiry: '2026-12-12' },
    { id: 2, name: 'Paracetamol', category: 'Medicine', expiry: '2026-12-30' },
  ])
  const [name, setName] = useState('')
  const [category, setCategory] = useState('Food')
  const [expiry, setExpiry] = useState('')
  const [photo, setPhoto] = useState(null)
  const [scanMessage, setScanMessage] = useState('')
  const [recipe, setRecipe] = useState('')

  function handlePhoto(e) {
    const file = e.target.files[0]
    if (!file) return
    setPhoto(URL.createObjectURL(file))
    setScanMessage('Photo selected. AI scanning will be connected next.')
  }

  function addItem() {
    if (!name || !expiry) return
    setItems([...items, { id: Date.now(), name, category, expiry }])
    setName('')
    setExpiry('')
  }

  function deleteItem(id) {
    setItems(items.filter((item) => item.id !== id))
  }

  const sorted = [...items].sort((a, b) => new Date(a.expiry) - new Date(b.expiry))
  const expiringSoon = sorted.filter((item) => {
    const d = daysLeft(item.expiry)
    return d >= 0 && d <= 3
  })

  function getRecipe() {
    const foods = expiringSoon.filter((item) => item.category === 'Food')
    if (foods.length === 0) {
      setRecipe('No food is expiring in the next 3 days. Nothing to cook urgently! 🎉')
      return
    }
    const names = foods.map((item) => item.name).join(', ')
    setRecipe(
      `Quick idea using ${names}:\n1. Gather ${names}.\n2. Combine them into a simple dish like a soup, smoothie or stir-fry.\n3. Cook and eat it today so nothing is wasted.\n\n(Sample text. Real AI recipes will be connected later.)`
    )
  }

  return (
    <div style={{ padding: 20, fontFamily: 'sans-serif', maxWidth: 500, margin: 'auto' }}>
      <h1>My Pantry Tracker</h1>

      {expiringSoon.length > 0 ? (
        <div style={{ background: '#fff3cd', border: '2px solid #ff6b6b', padding: 12, borderRadius: 8, marginBottom: 20 }}>
          <b>⚠️ Expiring soon!</b>
          {expiringSoon.map((item) => (
            <div key={item.id}>
              {item.name}: {daysLeft(item.expiry)} days left
            </div>
          ))}
        </div>
      ) : (
        <div style={{ background: '#d3f9d8', padding: 12, borderRadius: 8, marginBottom: 20 }}>
          ✅ Nothing expiring in the next 3 days
        </div>
      )}

      <div style={{ marginBottom: 20 }}>
        <button onClick={getRecipe}>🍳 Get a quick recipe</button>
        {recipe && (
          <div style={{ background: '#e7f5ff', padding: 12, borderRadius: 8, marginTop: 10, whiteSpace: 'pre-line' }}>
            {recipe}
          </div>
        )}
      </div>

      <div style={{ marginBottom: 20, padding: 12, border: '2px dashed gray', borderRadius: 8 }}>
        <b>📷 Scan a receipt or expiry label</b>
        <br />
        <input type="file" accept="image/*" capture="environment" onChange={handlePhoto} />
        {photo && (
          <div>
            <img src={photo} alt="preview" style={{ maxWidth: '100%', marginTop: 10, borderRadius: 8 }} />
            <p>{scanMessage}</p>
          </div>
        )}
      </div>

      <div style={{ marginBottom: 20 }}>
        <input
          placeholder="Item name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />{' '}
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option>Food</option>
          <option>Medicine</option>
        </select>{' '}
        <input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} />{' '}
        <button onClick={addItem}>Add</button>
      </div>

      {sorted.map((item) => {
        const d = daysLeft(item.expiry)
        const color = d < 0 ? '#999' : d <= 3 ? '#ff6b6b' : d <= 7 ? '#ffd166' : '#8ce99a'
        return (
          <div key={item.id} style={{ background: color, padding: 10, marginBottom: 10, borderRadius: 8 }}>
            <b>{item.name}</b> ({item.category}) <br />
            Expires: {item.expiry} ({d < 0 ? 'Expired' : d + ' days left'}) <br />
            <button onClick={() => deleteItem(item.id)}>Delete</button>
          </div>
        )
      })}
    </div>
  )
}

export default App