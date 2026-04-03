import { useState, useEffect, useCallback } from "react";
import { initializeApp } from "firebase/app";
import { getFirestore, doc, onSnapshot, setDoc } from "firebase/firestore";

// Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyB4FaFTXPPiO26UroN7m7uztQhiOrHFD7c",
  authDomain: "vaarles.firebaseapp.com",
  projectId: "vaarles",
  storageBucket: "vaarles.firebasestorage.app",
  messagingSenderId: "640582673069",
  appId: "1:640582673069:web:427ac28914e82ca0271c24"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const POINT_MULTIPLIERS = { 0: 3, 7: 2.5, 11: 1.5, 20: 1 };
const REWARD_TIERS = [
  { points: 10, label: "Lesefrø", emoji: "🌱" },
  { points: 25, label: "Bokspire", emoji: "🌿" },
  { points: 50, label: "Bokorm", emoji: "🐛" },
  { points: 80, label: "Sidesnapper", emoji: "🐟" },
  { points: 120, label: "Lesevenn", emoji: "🤝" },
  { points: 170, label: "Bokutforsker", emoji: "🧭" },
  { points: 225, label: "Lesehelt", emoji: "🦸" },
  { points: 290, label: "Bokdetektiv", emoji: "🔍" },
  { points: 370, label: "Sidesluker", emoji: "🌟" },
  { points: 460, label: "Leseløve", emoji: "🦁" },
  { points: 560, label: "Bokmester", emoji: "🏆" },
  { points: 680, label: "Ordkunstner", emoji: "🎨" },
  { points: 820, label: "Boktroldmann", emoji: "🧙" },
  { points: 980, label: "Lesevokter", emoji: "🛡️" },
  { points: 1150, label: "Sideridder", emoji: "⚔️" },
  { points: 1350, label: "Bokfalk", emoji: "🦅" },
  { points: 1600, label: "Leselegende", emoji: "👑" },
  { points: 1900, label: "Sidekonge", emoji: "🤴" },
  { points: 2250, label: "Bokdrage", emoji: "🐉" },
  { points: 2650, label: "Lesefeniks", emoji: "🔥" },
  { points: 3100, label: "Litteraturhelt", emoji: "⚡" },
  { points: 3600, label: "Boktitan", emoji: "🗿" },
  { points: 4100, label: "Ordkeiser", emoji: "👸" },
  { points: 4550, label: "Galakseleser", emoji: "🌌" },
  { points: 5000, label: "Universmester", emoji: "✨" },
];

function getMultiplier(age) {
  const thresholds = Object.keys(POINT_MULTIPLIERS).map(Number).sort((a, b) => b - a);
  for (const t of thresholds) {
    if (age >= t) return POINT_MULTIPLIERS[t];
  }
  return 3;
}

function calcPoints(pages, age) {
  return Math.round(pages * getMultiplier(age));
}

function getCurrentTier(points) {
  let current = null;
  for (const tier of REWARD_TIERS) {
    if (points >= tier.points) current = tier;
  }
  return current;
}

function getNextTier(points) {
  for (const tier of REWARD_TIERS) {
    if (points < tier.points) return tier;
  }
  return null;
}

const EMPTY_DATA = { users: [], books: [], logs: [] };

const inputStyle = {
  padding: "10px 14px", border: "1.5px solid #d4cbb8", borderRadius: 10,
  fontSize: 15, fontFamily: "'Source Sans 3', sans-serif", background: "#faf7f0", outline: "none",
};

const btnPrimary = {
  background: "#4a7c59", color: "white", border: "none", borderRadius: 10, padding: "10px 20px",
  fontSize: 15, fontWeight: 600, cursor: "pointer", fontFamily: "'Source Sans 3', sans-serif",
};

const btnSecondary = {
  background: "transparent", color: "#8a7e6b", border: "1.5px solid #d4cbb8", borderRadius: 10,
  padding: "10px 16px", fontSize: 15, cursor: "pointer", fontFamily: "'Source Sans 3', sans-serif",
};

const btnDanger = {
  background: "#c0392b", color: "white", border: "none", borderRadius: 10, padding: "8px 14px",
  fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "'Source Sans 3', sans-serif",
};

const cardStyle = {
  background: "#fffcf7", border: "2px solid #e8e0d4", borderRadius: 16, padding: 20,
};

const headingStyle = {
  fontFamily: "'Playfair Display', serif", margin: "0 0 14px", color: "#2c2c2c",
};

function ProgressBar({ current, max, color = "#4a7c59" }) {
  const pct = max > 0 ? Math.min((current / max) * 100, 100) : 0;
  return (
    <div style={{ background: "#e8e0d4", borderRadius: 12, height: 14, overflow: "hidden", width: "100%" }}>
      <div style={{ background: color, height: "100%", width: `${pct}%`, borderRadius: 12, transition: "width 0.6s ease" }} />
    </div>
  );
}

function ConfirmDialog({ message, onConfirm, onCancel }) {
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex",
      justifyContent: "center", alignItems: "center", zIndex: 1000, padding: 20,
    }}>
      <div style={{ ...cardStyle, maxWidth: 360, width: "100%", textAlign: "center" }}>
        <p style={{ fontSize: 15, color: "#2c2c2c", margin: "0 0 18px", lineHeight: 1.5 }}>{message}</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          <button onClick={onCancel} style={btnSecondary}>Avbryt</button>
          <button onClick={onConfirm} style={btnDanger}>Slett</button>
        </div>
      </div>
    </div>
  );
}

function UserCard({ user, data, onClick, isSelected }) {
  const userLogs = data.logs.filter((l) => l.userId === user.id);
  const totalPages = userLogs.reduce((s, l) => s + l.pages, 0);
  const totalPoints = calcPoints(totalPages, user.age);
  const booksFinished = [...new Set(userLogs.filter((l) => l.finished).map((l) => l.bookId))].length;
  const currentTier = getCurrentTier(totalPoints);
  const nextTier = getNextTier(totalPoints);

  return (
    <button
      onClick={onClick}
      style={{
        background: isSelected ? "#f5f0e8" : "#fffcf7",
        border: isSelected ? "2px solid #4a7c59" : "2px solid #e8e0d4",
        borderRadius: 16, padding: "18px 20px", cursor: "pointer", textAlign: "left", width: "100%",
        transition: "all 0.2s ease",
        boxShadow: isSelected ? "0 4px 16px rgba(74,124,89,0.15)" : "0 2px 8px rgba(0,0,0,0.04)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div>
          <span style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, color: "#2c2c2c" }}>
            {user.name}
          </span>
          <span style={{ fontSize: 13, color: "#8a7e6b", marginLeft: 8 }}>{user.age} år</span>
        </div>
        <span style={{ fontSize: 13, color: "#8a7e6b" }}>×{getMultiplier(user.age)} poeng/side</span>
      </div>
      <div style={{ display: "flex", gap: 16, fontSize: 14, color: "#5a5245", marginBottom: 10, flexWrap: "wrap" }}>
        <span>📖 {totalPages} sider</span>
        <span>✅ {booksFinished} bøker</span>
        <span style={{ fontWeight: 600, color: "#4a7c59" }}>⭐ {totalPoints} poeng</span>
      </div>
      {currentTier && (
        <div style={{ fontSize: 13, color: "#6b5e4a", marginBottom: 6 }}>
          {currentTier.emoji} {currentTier.label}
        </div>
      )}
      {nextTier && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#8a7e6b", marginBottom: 4 }}>
            <span>Neste: {nextTier.emoji} {nextTier.label}</span>
            <span>{totalPoints}/{nextTier.points}</span>
          </div>
          <ProgressBar current={totalPoints} max={nextTier.points} />
        </div>
      )}
    </button>
  );
}

function AddUserForm({ onAdd, onCancel }) {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  return (
    <div style={cardStyle}>
      <h3 style={headingStyle}>Ny leser</h3>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <input placeholder="Navn" value={name} onChange={(e) => setName(e.target.value)}
          style={{ ...inputStyle, flex: "1 1 140px" }} />
        <input placeholder="Alder" type="number" min="0" max="99" value={age}
          onChange={(e) => setAge(e.target.value)} style={{ ...inputStyle, width: 80 }} />
        <button onClick={() => { if (name.trim() && age) onAdd(name.trim(), parseInt(age)); }} style={btnPrimary}>
          Legg til
        </button>
        <button onClick={onCancel} style={btnSecondary}>Avbryt</button>
      </div>
    </div>
  );
}

function BookManager({ user, data, onDeleteBook }) {
  const userBooks = data.books.filter((b) => b.userId === user.id);
  const [confirmDelete, setConfirmDelete] = useState(null);

  if (userBooks.length === 0) return null;

  return (
    <div style={cardStyle}>
      <h3 style={headingStyle}>📚 Bøker</h3>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {userBooks.map((book) => {
          const bookLogs = data.logs.filter((l) => l.bookId === book.id);
          const readPages = bookLogs.reduce((s, l) => s + l.pages, 0);
          const isFinished = bookLogs.some((l) => l.finished);
          return (
            <div key={book.id} style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "10px 14px", background: "#faf7f0", borderRadius: 10,
            }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 500, color: "#2c2c2c" }}>
                  {book.title} {isFinished && "✅"}
                </div>
                <div style={{ fontSize: 12, color: "#8a7e6b" }}>{readPages}/{book.totalPages} sider</div>
              </div>
              <button
                onClick={() => setConfirmDelete(book.id)}
                style={{
                  background: "transparent", border: "none", color: "#c0392b", fontSize: 16,
                  cursor: "pointer", padding: "4px 8px", flexShrink: 0,
                }}
                title="Slett bok"
              >
                🗑️
              </button>
            </div>
          );
        })}
      </div>
      {confirmDelete && (
        <ConfirmDialog
          message="Er du sikker på at du vil slette denne boken og all tilhørende lesing?"
          onConfirm={() => { onDeleteBook(confirmDelete); setConfirmDelete(null); }}
          onCancel={() => setConfirmDelete(null)}
        />
      )}
    </div>
  );
}

function LogReadingForm({ user, data, onLog, onAddBook }) {
  const [bookId, setBookId] = useState("");
  const [pages, setPages] = useState("");
  const [finished, setFinished] = useState(false);
  const [showNewBook, setShowNewBook] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newTotalPages, setNewTotalPages] = useState("");

  const userBooks = data.books.filter((b) => b.userId === user.id);
  const activeBooks = userBooks.filter((b) => {
    const logs = data.logs.filter((l) => l.bookId === b.id);
    return !logs.some((l) => l.finished);
  });

  return (
    <div style={cardStyle}>
      <h3 style={headingStyle}>Logg lesing for {user.name}</h3>
      {!showNewBook ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <select value={bookId} onChange={(e) => setBookId(e.target.value)}
              style={{ ...inputStyle, flex: "1 1 180px", appearance: "auto" }}>
              <option value="">Velg bok...</option>
              {activeBooks.map((b) => (
                <option key={b.id} value={b.id}>{b.title} ({b.totalPages} s.)</option>
              ))}
            </select>
            <button onClick={() => setShowNewBook(true)} style={{
              background: "transparent", color: "#4a7c59", border: "1.5px solid #4a7c59", borderRadius: 10,
              padding: "10px 16px", fontSize: 14, cursor: "pointer", fontFamily: "'Source Sans 3', sans-serif",
              fontWeight: 600, whiteSpace: "nowrap",
            }}>
              + Ny bok
            </button>
          </div>
          {bookId && (
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <input placeholder="Sider lest" type="number" min="1" value={pages}
                onChange={(e) => setPages(e.target.value)} style={{ ...inputStyle, width: 110 }} />
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, color: "#5a5245", cursor: "pointer" }}>
                <input type="checkbox" checked={finished} onChange={(e) => setFinished(e.target.checked)}
                  style={{ width: 18, height: 18, accentColor: "#4a7c59" }} />
                Ferdig med boken
              </label>
              <button onClick={() => {
                if (pages && parseInt(pages) > 0) {
                  onLog(bookId, parseInt(pages), finished);
                  setPages(""); setFinished(false);
                  if (finished) setBookId("");
                }
              }} style={btnPrimary}>Lagre</button>
            </div>
          )}
          {bookId && (() => {
            const book = data.books.find((b) => b.id === bookId);
            const bookLogs = data.logs.filter((l) => l.bookId === bookId);
            const readPages = bookLogs.reduce((s, l) => s + l.pages, 0);
            if (!book) return null;
            return (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#8a7e6b", marginBottom: 4 }}>
                  <span>Fremgang i boken</span>
                  <span>{readPages}/{book.totalPages} sider</span>
                </div>
                <ProgressBar current={readPages} max={book.totalPages} color="#b8860b" />
              </div>
            );
          })()}
        </div>
      ) : (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input placeholder="Boktittel" value={newTitle} onChange={(e) => setNewTitle(e.target.value)}
            style={{ ...inputStyle, flex: "1 1 180px" }} />
          <input placeholder="Antall sider" type="number" min="1" value={newTotalPages}
            onChange={(e) => setNewTotalPages(e.target.value)} style={{ ...inputStyle, width: 110 }} />
          <button onClick={() => {
            if (newTitle.trim() && newTotalPages) {
              onAddBook(newTitle.trim(), parseInt(newTotalPages));
              setNewTitle(""); setNewTotalPages(""); setShowNewBook(false);
            }
          }} style={btnPrimary}>Legg til</button>
          <button onClick={() => setShowNewBook(false)} style={btnSecondary}>Avbryt</button>
        </div>
      )}
    </div>
  );
}

function ReadingLog({ user, data, onEditLog, onDeleteLog }) {
  const userLogs = data.logs
    .filter((l) => l.userId === user.id)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const [editingId, setEditingId] = useState(null);
  const [editPages, setEditPages] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);

  if (userLogs.length === 0) {
    return (
      <div style={{ textAlign: "center", padding: 30, color: "#8a7e6b", fontSize: 14 }}>
        Ingen lesing logget ennå. Start med å legge til en bok!
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <h3 style={{ fontFamily: "'Playfair Display', serif", margin: "0 0 8px", color: "#2c2c2c", fontSize: 18 }}>
        Leselogg
      </h3>
      {userLogs.slice(0, 20).map((log) => {
        const book = data.books.find((b) => b.id === log.bookId);
        const pts = calcPoints(log.pages, user.age);
        const isEditing = editingId === log.id;
        return (
          <div key={log.id} style={{
            display: "flex", justifyContent: "space-between", alignItems: "center",
            padding: "10px 14px", background: isEditing ? "#f5f0e8" : "#faf7f0", borderRadius: 10, fontSize: 14,
            border: isEditing ? "1.5px solid #4a7c59" : "1.5px solid transparent",
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <span style={{ color: "#2c2c2c", fontWeight: 500 }}>{book?.title || "Ukjent"}</span>
              {log.finished && <span style={{ marginLeft: 6 }}>✅</span>}
              <span style={{ color: "#8a7e6b", marginLeft: 8, fontSize: 12 }}>
                {new Date(log.date).toLocaleDateString("nb-NO")}
              </span>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}>
              {isEditing ? (
                <>
                  <input type="number" min="1" value={editPages}
                    onChange={(e) => setEditPages(e.target.value)}
                    style={{ ...inputStyle, width: 70, padding: "6px 10px", fontSize: 14 }} />
                  <button onClick={() => {
                    if (editPages && parseInt(editPages) > 0) {
                      onEditLog(log.id, parseInt(editPages));
                      setEditingId(null);
                    }
                  }} style={{ ...btnPrimary, padding: "6px 12px", fontSize: 13 }}>OK</button>
                  <button onClick={() => setEditingId(null)}
                    style={{ background: "transparent", border: "none", color: "#8a7e6b", cursor: "pointer", fontSize: 13 }}>
                    ✕
                  </button>
                </>
              ) : (
                <>
                  <span style={{ color: "#5a5245", fontSize: 13 }}>{log.pages} s.</span>
                  <span style={{ color: "#4a7c59", fontWeight: 600, fontSize: 13 }}>+{pts} p</span>
                  <button onClick={() => { setEditingId(log.id); setEditPages(String(log.pages)); }}
                    style={{ background: "transparent", border: "none", cursor: "pointer", fontSize: 14, padding: "2px 4px" }}
                    title="Rediger">✏️</button>
                  <button onClick={() => setConfirmDelete(log.id)}
                    style={{ background: "transparent", border: "none", cursor: "pointer", fontSize: 14, padding: "2px 4px", color: "#c0392b" }}
                    title="Slett">🗑️</button>
                </>
              )}
            </div>
          </div>
        );
      })}
      {confirmDelete && (
        <ConfirmDialog
          message="Slette denne leseregistreringen?"
          onConfirm={() => { onDeleteLog(confirmDelete); setConfirmDelete(null); }}
          onCancel={() => setConfirmDelete(null)}
        />
      )}
    </div>
  );
}

function FamilyBoard({ data }) {
  const ranked = data.users
    .map((u) => {
      const userLogs = data.logs.filter((l) => l.userId === u.id);
      const totalPages = userLogs.reduce((s, l) => s + l.pages, 0);
      const totalPoints = calcPoints(totalPages, u.age);
      const booksFinished = [...new Set(userLogs.filter((l) => l.finished).map((l) => l.bookId))].length;
      const tier = getCurrentTier(totalPoints);
      return { ...u, totalPages, totalPoints, booksFinished, tier };
    })
    .sort((a, b) => b.totalPoints - a.totalPoints);
  const familyTotal = ranked.reduce((s, u) => s + u.totalPages, 0);

  return (
    <div style={cardStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <h3 style={{ ...headingStyle, margin: 0 }}>Familietavle</h3>
        <span style={{ fontSize: 14, color: "#4a7c59", fontWeight: 600 }}>📚 {familyTotal} sider totalt</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {ranked.map((u, i) => (
          <div key={u.id} style={{
            display: "flex", justifyContent: "space-between", alignItems: "center",
            padding: "12px 16px", background: i === 0 ? "#f0ead2" : "#faf7f0", borderRadius: 12,
            border: i === 0 ? "1.5px solid #d4c080" : "1px solid transparent",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 18, width: 28, textAlign: "center" }}>
                {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`}
              </span>
              <div>
                <div style={{ fontWeight: 600, color: "#2c2c2c", fontSize: 15 }}>{u.name}</div>
                <div style={{ fontSize: 12, color: "#8a7e6b" }}>
                  {u.tier ? `${u.tier.emoji} ${u.tier.label}` : "Nybegynner"} · {u.booksFinished} bøker
                </div>
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontWeight: 700, color: "#4a7c59", fontSize: 16 }}>{u.totalPoints} p</div>
              <div style={{ fontSize: 12, color: "#8a7e6b" }}>{u.totalPages} sider</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function RewardTiersInfo() {
  return (
    <div style={cardStyle}>
      <h3 style={headingStyle}>Premienivåer</h3>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {REWARD_TIERS.map((t) => (
          <div key={t.points} style={{
            display: "flex", justifyContent: "space-between", alignItems: "center",
            padding: "8px 12px", background: "#faf7f0", borderRadius: 10, fontSize: 14,
          }}>
            <span>{t.emoji} <strong>{t.label}</strong></span>
            <span style={{ color: "#8a7e6b" }}>{t.points} poeng</span>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 14, fontSize: 13, color: "#8a7e6b", lineHeight: 1.5 }}>
        <strong>Poengberegning:</strong> Yngre lesere får flere poeng per side.
        0–6 år: ×3 · 7–10 år: ×2.5 · 11–19 år: ×1.5 · 20+ år: ×1
      </div>
    </div>
  );
}

export default function VaarlesApp() {
  const [data, setData] = useState(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);
  const [showAddUser, setShowAddUser] = useState(false);
  const [view, setView] = useState("home");

  // Listen to Firebase in real-time
  useEffect(() => {
    const unsub = onSnapshot(doc(db, "vaarles", "data"), (snap) => {
      if (snap.exists()) {
        setData(snap.data());
      } else {
        setData(EMPTY_DATA);
      }
      setLoading(false);
    }, (err) => {
      console.error("Firebase error:", err);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const persist = useCallback((newData) => {
    setData(newData);
    setDoc(doc(db, "vaarles", "data"), newData).catch((err) =>
      console.error("Lagring feilet:", err)
    );
  }, []);

  const addUser = (name, age) => {
    persist({ ...data, users: [...data.users, { id: Date.now().toString(), name, age }] });
    setShowAddUser(false);
  };

  const addBook = (userId, title, totalPages) => {
    persist({ ...data, books: [...data.books, { id: Date.now().toString(), userId, title, totalPages }] });
  };

  const deleteBook = (bookId) => {
    persist({
      ...data,
      books: data.books.filter((b) => b.id !== bookId),
      logs: data.logs.filter((l) => l.bookId !== bookId),
    });
  };

  const logReading = (userId, bookId, pages, finished) => {
    const log = { id: Date.now().toString(), userId, bookId, pages, finished, date: new Date().toISOString() };
    persist({ ...data, logs: [...data.logs, log] });
  };

  const editLog = (logId, newPages) => {
    persist({ ...data, logs: data.logs.map((l) => l.id === logId ? { ...l, pages: newPages } : l) });
  };

  const deleteLog = (logId) => {
    persist({ ...data, logs: data.logs.filter((l) => l.id !== logId) });
  };

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh",
        fontFamily: "'Source Sans 3', sans-serif", color: "#8a7e6b" }}>
        Laster...
      </div>
    );
  }

  const user = data.users.find((u) => u.id === selectedUser);

  return (
    <div style={{ fontFamily: "'Source Sans 3', sans-serif", minHeight: "100vh",
      background: "linear-gradient(165deg, #f5f0e8 0%, #ede6d8 50%, #e8dcc8 100%)" }}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800&family=Source+Sans+3:wght@400;500;600;700&display=swap" rel="stylesheet" />

      <div style={{
        background: "linear-gradient(135deg, #4a7c59 0%, #3a6347 100%)", padding: "28px 24px 24px",
        color: "white", borderRadius: "0 0 28px 28px", boxShadow: "0 4px 20px rgba(74,124,89,0.25)",
      }}>
        <div style={{ maxWidth: 600, margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 32, margin: 0, fontWeight: 800,
                letterSpacing: -0.5, cursor: "pointer" }}
                onClick={() => { setView("home"); setSelectedUser(null); }}>
                🌿 Vårles
              </h1>
              <p style={{ margin: "4px 0 0", fontSize: 14, opacity: 0.85 }}>Familiens lesekonkurranse</p>
            </div>
            <button onClick={() => setView(view === "rewards" ? "home" : "rewards")} style={{
              background: view === "rewards" ? "rgba(255,255,255,0.25)" : "rgba(255,255,255,0.12)",
              border: "none", borderRadius: 10, padding: "8px 14px", color: "white", fontSize: 13,
              cursor: "pointer", fontFamily: "'Source Sans 3', sans-serif", fontWeight: 500,
            }}>
              🏆 Premier
            </button>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 600, margin: "0 auto", padding: "20px 16px 40px" }}>
        {view === "rewards" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <button onClick={() => setView("home")} style={{
              background: "transparent", border: "none", color: "#4a7c59", fontSize: 14,
              cursor: "pointer", fontFamily: "'Source Sans 3', sans-serif", fontWeight: 600,
              textAlign: "left", padding: 0,
            }}>← Tilbake</button>
            <RewardTiersInfo />
          </div>
        ) : selectedUser && user ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <button onClick={() => { setSelectedUser(null); setView("home"); }} style={{
              background: "transparent", border: "none", color: "#4a7c59", fontSize: 14,
              cursor: "pointer", fontFamily: "'Source Sans 3', sans-serif", fontWeight: 600,
              textAlign: "left", padding: 0,
            }}>← Tilbake</button>
            <UserCard user={user} data={data} onClick={() => {}} isSelected={true} />
            <LogReadingForm user={user} data={data}
              onLog={(bookId, pages, finished) => logReading(user.id, bookId, pages, finished)}
              onAddBook={(title, totalPages) => addBook(user.id, title, totalPages)} />
            <BookManager user={user} data={data} onDeleteBook={deleteBook} />
            <ReadingLog user={user} data={data} onEditLog={editLog} onDeleteLog={deleteLog} />
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {data.users.length > 1 && <FamilyBoard data={data} />}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ fontFamily: "'Playfair Display', serif", margin: 0, fontSize: 20, color: "#2c2c2c" }}>
                Lesere
              </h2>
              <button onClick={() => setShowAddUser(true)} style={{ ...btnPrimary, padding: "8px 16px", fontSize: 14 }}>
                + Ny leser
              </button>
            </div>
            {showAddUser && <AddUserForm onAdd={addUser} onCancel={() => setShowAddUser(false)} />}
            {data.users.length === 0 && !showAddUser ? (
              <div style={{ textAlign: "center", padding: 40, color: "#8a7e6b" }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>📚</div>
                <p style={{ fontSize: 16, margin: 0 }}>Velkommen til Vårles!</p>
                <p style={{ fontSize: 14, margin: "8px 0 0" }}>Legg til familiens lesere for å komme i gang.</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {data.users.map((u) => (
                  <UserCard key={u.id} user={u} data={data}
                    onClick={() => { setSelectedUser(u.id); setView("user"); }} isSelected={false} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
