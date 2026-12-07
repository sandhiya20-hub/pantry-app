import { useState } from 'react'

function daysLeft(expiry) {
  const today = new Date()
  const end = new Date(expiry)
  return Math.ceil((end - today) / (1000 * 60 * 60 * 24))
}

function App() {
  const [items, setItems] = useState([
    { id: 1, name: 'Milk', category: 'Food', expiry: '2026-12-09' },
    { id: 2, name: 'Paracetamol', category: 'Medicine', expiry: '2026-12-30' },
  ])
  const [name, setName] = useState('')
  const [category, setCategory] = useState('Food')
  const [expiry, setExpiry] = useState('')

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

  return (
    <div style={{ padding: 20, fontFamily: 'sans-serif', maxWidth: 500, margin: 'auto' }}>
      <h1>My Pantry Tracker</h1>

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