import { useEffect, useMemo, useRef, useState } from "react";
import {
  createRoom,
  getMe,
  getSessionKey,
  listMessages,
  listRooms,
  login,
  register,
  sendMessage,
  setSessionKey,
  searchUsers,
} from "./api.js";
import {
  decryptString,
  deriveWrappingKey,
  encryptString,
  exportKeyJwk,
  generateRoomKey,
  importPublicKey,
  wrapSessionKey,
  unwrapSessionKey,
} from "./crypto.js";
import { connectToRoom } from "./websocket.js";
import { clearLocalKeyPair, ensureLocalKeyPair, syncMyPublicKey } from "./e2ee.js";
import { RefreshCw, Copy, Sparkles, KeyRound, CheckSquare, ShieldOff, LogOut, Send, Plus, X } from "lucide-react";
import "./App.css";

const CHECKLIST_STORAGE = "sakura_checklist_dismissed";

function App() {
  const [view, setView] = useState("home");
  const [authStatus, setAuthStatus] = useState("");
  const [chatStatus, setChatStatus] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [keyPayload, setKeyPayload] = useState("");
  const [roomName, setRoomName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  const [activeReactionPickerMessageId, setActiveReactionPickerMessageId] = useState(null);
  const [messageReactions, setMessageReactions] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("sakura_reactions")) || {};
    } catch (_err) {
      return {};
    }
  });
  const [flyingEmojis, setFlyingEmojis] = useState([]);
  const [showHandoff, setShowHandoff] = useState(false);

  const socketRef = useRef(null);
  const sessionKeyCache = useRef(new Map());

  const isLoggedIn = useMemo(() => Boolean(currentUser), [currentUser]);

  const setStatus = (message, isError = false) => {
    if (view === "chat") {
      setChatStatus(message);
    } else {
      setAuthStatus(message);
    }
    if (isError) {
      // no-op; status color handled in CSS
    }
  };

  useEffect(() => {
    const dismissed = localStorage.getItem(CHECKLIST_STORAGE);
    setChecklistOpen(!dismissed);
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }
    const timeoutId = setTimeout(async () => {
      setIsSearching(true);
      try {
        const results = await searchUsers(searchQuery);
        setSearchResults(results);
      } catch (err) {
        setChatStatus(err.message || "Failed to search users");
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 300);
    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const user = await getMe();
        setCurrentUser(user);
        await syncMyPublicKey();
        await loadRooms();
        setView("chat");
        setChatStatus("Keys synced. Pick or create a room.");
      } catch (_err) {
        setView("auth");
      }
    };
    bootstrap();
  }, []);



  useEffect(() => {
    localStorage.setItem("sakura_reactions", JSON.stringify(messageReactions));
  }, [messageReactions]);

  useEffect(() => {
    if (flyingEmojis.length === 0) return;
    let active = true;
    const updatePhysics = () => {
      if (!active) return;
      setFlyingEmojis((prev) => {
        const next = prev
          .map((emoji) => ({
            ...emoji,
            x: emoji.x + emoji.vx,
            y: emoji.y + emoji.vy,
            vy: emoji.vy + 0.16,
            alpha: emoji.alpha - 0.02,
            rotation: emoji.rotation + emoji.spin,
          }))
          .filter((emoji) => emoji.alpha > 0);
        if (next.length > 0) {
          requestAnimationFrame(updatePhysics);
        }
        return next;
      });
    };
    requestAnimationFrame(updatePhysics);
    return () => {
      active = false;
    };
  }, [flyingEmojis.length]);

  const spawnEmojiBurst = (emoji, count, startX, startY) => {
    const newEmojis = [];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 5 + 2;
      newEmojis.push({
        id: Math.random() + "_" + Date.now(),
        emoji,
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (Math.random() * 3 + 2),
        alpha: 1.0,
        scale: Math.random() * 0.5 + 0.8,
        rotation: Math.random() * 360,
        spin: Math.random() * 10 - 5,
      });
    }
    setFlyingEmojis((prev) => [...prev, ...newEmojis]);
  };

  const handleAddReaction = (messageId, emoji, event) => {
    event.stopPropagation();
    setMessageReactions((prev) => {
      const current = prev[messageId] || {};
      return {
        ...prev,
        [messageId]: {
          ...current,
          [emoji]: (current[emoji] || 0) + 1,
        },
      };
    });
    spawnEmojiBurst(emoji, 15, event.clientX, event.clientY);
    setActiveReactionPickerMessageId(null);
  };

  const triggerFullScreenBurst = () => {
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;
    let emoji = "🌸";
    if (theme === "red") emoji = "🌹";
    if (theme === "peach") emoji = "🍑";
    if (theme === "black") emoji = "✨";
    spawnEmojiBurst(emoji, 45, centerX, centerY);
  };

  // Close emoji reaction picker on click outside
  useEffect(() => {
    const handleGlobalClick = () => {
      setActiveReactionPickerMessageId(null);
    };
    window.addEventListener("click", handleGlobalClick);
    return () => {
      window.removeEventListener("click", handleGlobalClick);
    };
  }, []);

  const ensureSessionKey = async (roomId) => {
    if (sessionKeyCache.current.has(roomId)) {
      return sessionKeyCache.current.get(roomId);
    }

    const keyPair = await ensureLocalKeyPair();
    const publicJwk = await exportKeyJwk(keyPair.publicKey);
    const publicKey = await importPublicKey(publicJwk);
    const wrappingKey = await deriveWrappingKey(keyPair.privateKey, publicKey);

    try {
      const payload = await getSessionKey(roomId);
      const sessionKey = await unwrapSessionKey(payload.encrypted_session_key, wrappingKey);
      sessionKeyCache.current.set(roomId, sessionKey);
      return sessionKey;
    } catch (_err) {
      const sessionKey = await generateRoomKey();
      const wrapped = await wrapSessionKey(sessionKey, wrappingKey);
      await setSessionKey(roomId, wrapped);
      sessionKeyCache.current.set(roomId, sessionKey);
      return sessionKey;
    }
  };

  const loadRooms = async () => {
    try {
      const list = await listRooms();
      setRooms(list);
    } catch (err) {
      setChatStatus(err.message || "Unable to load rooms");
    }
  };

  const selectRoom = async (room) => {
    setActiveRoom(room);
    setMessages([]);
    setChatStatus("");

    if (socketRef.current) {
      socketRef.current.close();
    }

    try {
      const sessionKey = await ensureSessionKey(room.id);
      const history = await listMessages(room.id);
      const decrypted = await Promise.all(
        history.map(async (message) => {
          const text = await decryptString(sessionKey, JSON.parse(message.encrypted_content));
          return {
            id: message.id,
            text,
            mine: message.sender.id === currentUser.id,
          };
        }),
      );
      setMessages(decrypted);

      socketRef.current = connectToRoom(room.id, async (payload) => {
        try {
          const text = await decryptString(sessionKey, JSON.parse(payload.encrypted_content));
          setMessages((prev) => [
            ...prev,
            { id: payload.id, text, mine: payload.sender_id === currentUser.id },
          ]);
        } catch (_err) {
          setChatStatus("Unable to decrypt an incoming message");
        }
      });
    } catch (err) {
      setChatStatus(err.message || "Failed to open room");
    }
  };

  const handleSendMessage = async (event) => {
    event.preventDefault();
    if (!activeRoom) {
      setChatStatus("Select a room before sending messages");
      return;
    }

    const text = event.target.message.value.trim();
    if (!text) {
      return;
    }

    try {
      const sessionKey = await ensureSessionKey(activeRoom.id);
      const encryptedPayload = await encryptString(sessionKey, text);
      const encryptedString = JSON.stringify(encryptedPayload);

      await sendMessage(activeRoom.id, encryptedString);
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({ encrypted_content: encryptedString }));
      }
      event.target.reset();
    } catch (err) {
      setChatStatus(err.message || "Failed to send message");
    }
  };

  const handleCreateRoomWithUser = async (user) => {
    const name = roomName.trim() || `Chat with ${user.username}`;
    const userId = Number(user.id);

    try {
      const room = await createRoom({ name, participants: [userId], is_direct: true });
      setRoomName("");
      setSearchQuery("");
      setSearchResults([]);
      await loadRooms();
      await selectRoom(room);
    } catch (err) {
      setChatStatus(err.message || "Unable to create room");
    }
  };

  const handleAuth = async (event, mode) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const payload = Object.fromEntries(formData);

    try {
      if (mode === "login") {
        await login(payload);
      } else {
        await register(payload);
      }
      await syncMyPublicKey();
      const user = await getMe();
      setCurrentUser(user);
      setView("chat");
      setAuthStatus("");
      await loadRooms();
      setChatStatus("Keys synced. Pick or create a room.");
    } catch (err) {
      setAuthStatus(err.message || "Authentication failed");
    }
  };

  const handleCopyId = async () => {
    if (!currentUser) {
      setChatStatus("Login first to copy your id");
      return;
    }
    try {
      await navigator.clipboard.writeText(String(currentUser.id));
      setChatStatus("User id copied to clipboard.");
    } catch (_err) {
      setChatStatus(`Your user id is ${currentUser.id}`);
    }
  };

  const handleExportKey = async () => {
    if (!activeRoom) {
      setChatStatus("Select a room before exporting keys");
      return;
    }

    try {
      const sessionKey = await ensureSessionKey(activeRoom.id);
      const keyPair = await ensureLocalKeyPair();
      const publicJwk = await exportKeyJwk(keyPair.publicKey);
      const publicKey = await importPublicKey(publicJwk);
      const wrappingKey = await deriveWrappingKey(keyPair.privateKey, publicKey);
      const wrapped = await wrapSessionKey(sessionKey, wrappingKey);
      setKeyPayload(wrapped);
      await navigator.clipboard.writeText(wrapped);
      setChatStatus("Session key payload copied.");
    } catch (err) {
      setChatStatus(err.message || "Unable to export session key");
    }
  };

  const handleImportKey = async () => {
    if (!activeRoom) {
      setChatStatus("Select a room before importing keys");
      return;
    }
    if (!keyPayload.trim()) {
      setChatStatus("Paste a payload first");
      return;
    }
    try {
      await setSessionKey(activeRoom.id, keyPayload.trim());
      sessionKeyCache.current.delete(activeRoom.id);
      setChatStatus("Session key payload saved. Reload room to decrypt.");
    } catch (err) {
      setChatStatus(err.message || "Unable to save session key");
    }
  };

  const handleResetKeys = () => {
    clearLocalKeyPair();
    sessionKeyCache.current.clear();
    setKeyPayload("");
    setChatStatus("Local keys reset. Sync keys again.");
  };

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    sessionKeyCache.current.clear();
    if (socketRef.current) {
      socketRef.current.close();
    }
    setCurrentUser(null);
    setView("auth");
    setChatStatus("");
  };

  const handleChecklistDismiss = () => {
    localStorage.setItem(CHECKLIST_STORAGE, "true");
    setChecklistOpen(false);
  };

  const burstEmoji = "✨";

  return (
    <main className="page">

      {view === "home" && (
        <section className="hero view-enter">
          <div className="glass card">
            <p className="eyebrow">Sakura Chat</p>
            <h1>Quietly secure, warmly human.</h1>
            <p className="lede">
              A minimal end-to-end encrypted chat demo. Sign in, sync your keys, and
              send encrypted messages.
            </p>
            <div className="actions">
              <button className="btn primary" type="button" onClick={() => setView("auth")}
              >
                Start
              </button>
              <button className="btn ghost" type="button" onClick={() => setView("chat")}
              >
                Open Chat
              </button>
            </div>
          </div>
          <div className="orb orb-a"></div>
          <div className="orb orb-b"></div>
        </section>
      )}

      {view === "auth" && (
        <section className="auth-grid view-enter">
          <div className="glass card">
            <p className="eyebrow">Welcome back</p>
            <h2>Sign in</h2>
            <form className="stack" onSubmit={(event) => handleAuth(event, "login")}
            >
              <label>
                Username
                <input name="username" type="text" required />
              </label>
              <label>
                Password
                <input name="password" type="password" required />
              </label>
              <button className="btn primary" type="submit">Login</button>
            </form>
          </div>

          <div className="glass card">
            <p className="eyebrow">New here?</p>
            <h2>Create account</h2>
            <form className="stack" onSubmit={(event) => handleAuth(event, "register")}
            >
              <label>
                Username
                <input name="username" type="text" required />
              </label>
              <label>
                Email
                <input name="email" type="email" required />
              </label>
              <label>
                Password
                <input name="password" type="password" required />
              </label>
              <button className="btn ghost" type="submit">Register</button>
            </form>
          </div>
          <section className="status">{authStatus}</section>
          <section className="glass guide">
            <p className="eyebrow">Demo guide</p>
            <ol className="guide-list">
              <li>Register two users on this screen.</li>
              <li>Login with one user and open chat.</li>
              <li>Create a room using the other user's id.</li>
              <li>Send messages and watch them decrypt in real time.</li>
            </ol>
          </section>
        </section>
      )}

      {view === "chat" && (
        <section className="chat-layout view-enter">
          <aside className="glass sidebar">
            <div className="stack">
              <h2>Your Rooms</h2>
              <div className="stack">
                <label>
                  Room name
                  <input
                    value={roomName}
                    onChange={(event) => setRoomName(event.target.value)}
                    type="text"
                    placeholder="Private chat"
                  />
                </label>
                <div className="search-container">
                  <label>
                    Search users
                    <input
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      type="text"
                      placeholder="Username..."
                    />
                  </label>
                  {searchResults.length > 0 && (
                    <div className="search-results glass">
                      {searchResults.map((user) => (
                        <button
                          key={user.id}
                          className="search-result-item"
                          onClick={() => handleCreateRoomWithUser(user)}
                        >
                          <span>{user.username}</span>
                          <Plus size={16} className="add-icon" />
                        </button>
                      ))}
                    </div>
                  )}
                  {isSearching && <div className="search-status">Searching...</div>}
                </div>
              </div>
              <div className="room-list">
                {rooms.map((room) => (
                  <button
                    key={room.id}
                    className="room-pill"
                    type="button"
                    onClick={() => selectRoom(room)}
                  >
                    {room.name}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          <section className="glass chat-panel">
            <div className="chat-header">
              <div className="chat-header-left">
                <p className="eyebrow">Encrypted room</p>
                <h2>{activeRoom ? activeRoom.name : "Select a room"}</h2>
              </div>
              <div className="header-actions">
                <button className="btn ghost icon-btn" title="Sync keys" type="button" onClick={syncMyPublicKey}>
                  <RefreshCw size={18} />
                </button>
                <button className="btn ghost icon-btn" title="Copy my id" type="button" onClick={handleCopyId}>
                  <Copy size={18} />
                </button>
                <button className="btn ghost icon-btn" title={`Burst ${burstEmoji}`} type="button" onClick={triggerFullScreenBurst}>
                  <Sparkles size={18} />
                </button>
                <button className={`btn ghost icon-btn ${showHandoff ? "primary" : ""}`} title="Handoff" type="button" onClick={() => setShowHandoff(!showHandoff)}>
                  <KeyRound size={18} />
                </button>
                <button className="btn ghost icon-btn" title="Checklist" type="button" onClick={() => setChecklistOpen(true)}>
                  <CheckSquare size={18} />
                </button>
                <button className="btn ghost icon-btn" title="Reset keys" type="button" onClick={handleResetKeys}>
                  <ShieldOff size={18} />
                </button>
                <button className="btn ghost icon-btn" title="Logout" type="button" onClick={handleLogout}>
                  <LogOut size={18} />
                </button>
              </div>
            </div>

            <div className="status">{chatStatus}</div>

            {!activeRoom && (
              <section className="glass hint">
                <p className="eyebrow">Quick demo</p>
                <p className="hint-text">
                  Copy your user id, share it with a friend, create a room, then sync keys on both sides.
                </p>
              </section>
            )}

            {showHandoff && (
              <section className="glass handoff">
                <p className="eyebrow">Session key handoff</p>
                <p className="hint-text">Use this to copy or paste a wrapped session key payload.</p>
                <div className="handoff-actions">
                  <button className="btn ghost" type="button" onClick={handleExportKey}
                  >
                    Copy payload
                  </button>
                  <button className="btn ghost" type="button" onClick={handleImportKey}
                  >
                    Save payload
                  </button>
                </div>
                <textarea
                  rows="4"
                  placeholder="Paste wrapped session key payload"
                  value={keyPayload}
                  onChange={(event) => setKeyPayload(event.target.value)}
                />
              </section>
            )}

            <div className="messages">
              {messages.map((message) => {
                const reactionsForMsg = messageReactions[message.id] || {};
                const isPickerOpen = activeReactionPickerMessageId === message.id;

                return (
                  <div
                    key={message.id}
                    className={`message${message.mine ? " me" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveReactionPickerMessageId(isPickerOpen ? null : message.id);
                    }}
                  >
                    {message.text}

                    {/* Reactions Display */}
                    {Object.keys(reactionsForMsg).length > 0 && (
                      <div className="reactions-container">
                        {Object.entries(reactionsForMsg).map(([emoji, count]) => (
                          <span key={emoji} className="reaction-tag">
                            <span>{emoji}</span>
                            <span className="reaction-count">{count}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Reaction Picker Popup */}
                    {isPickerOpen && (
                      <div className="message-reaction-picker" onClick={(e) => e.stopPropagation()}>
                        {["❤️", "😂", "👍", "🔥", "🎉"].map((emoji) => (
                          <button
                            key={emoji}
                            className="picker-emoji"
                            type="button"
                            onClick={(e) => handleAddReaction(message.id, emoji, e)}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <form className="message-form" onSubmit={handleSendMessage}>
              <input name="message" type="text" placeholder="Type an encrypted message" />
              <button className="btn primary icon-btn" type="submit" title="Send">
                <Send size={18} />
              </button>
            </form>
          </section>
        </section>
      )}

      {checklistOpen && (
        <div className="overlay open">
          <div className="glass overlay-card">
            <div className="overlay-header">
              <h2>Demo checklist</h2>
              <button className="btn ghost icon-btn" type="button" onClick={() => setChecklistOpen(false)} title="Close">
                <X size={18} />
              </button>
            </div>
            <ol className="guide-list">
              <li>Register two users on the login view.</li>
              <li>Login as user A and open chat.</li>
              <li>Copy your user id and share it with user B.</li>
              <li>Create a room with user B's id.</li>
              <li>Sync keys on both sides.</li>
              <li>Send messages to see live decryption.</li>
            </ol>
            <button className="btn primary" type="button" onClick={handleChecklistDismiss}
            >
              Do not show again
            </button>
          </div>
        </div>
      )}

      {!isLoggedIn && view === "chat" && (
        <div className="overlay open">
          <div className="glass overlay-card">
            <div className="overlay-header">
              <h2>Login required</h2>
            </div>
            <p className="lede">Please sign in to access the encrypted chat.</p>
            <button className="btn primary" type="button" onClick={() => setView("auth")}
            >
              Go to login
            </button>
          </div>
        </div>
      )}

      {/* Flying Emojis Physics Simulation Render */}
      {flyingEmojis.map((e) => (
        <div
          key={e.id}
          className="flying-emoji"
          style={{
            left: e.x,
            top: e.y,
            opacity: e.alpha,
            transform: `translate3d(-50%, -50%, 0) scale(${e.scale}) rotate(${e.rotation}deg)`,
          }}
        >
          {e.emoji}
        </div>
      ))}
    </main>
  );
}

export default App;
