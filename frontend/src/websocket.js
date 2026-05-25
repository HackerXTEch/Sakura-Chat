export function connectToRoom(roomId, onMessage) {
  const socket = new WebSocket(`ws://localhost:8000/ws/chat/${roomId}/`);

  socket.addEventListener("message", (event) => {
    try {
      const payload = JSON.parse(event.data);
      onMessage(payload);
    } catch (_err) {
      // ignore malformed payloads
    }
  });

  return socket;
}
