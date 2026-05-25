# Django E2E Encryption Chat App - Development Plan

## Project Overview
Build a secure Django-based real-time chat application with:
- User authentication (login/registration)
- End-to-end encryption (E2EE) for messages
- Real-time messaging capability
- User-friendly web interface

---

## Architecture & Technology Stack

### Backend
- **Framework**: Django 4.x + Django REST Framework
- **WebSocket**: Django Channels (for real-time messaging)
- **Database**: PostgreSQL (or SQLite for development)
- **Encryption**: PyCryptodome (AES encryption)
- **Authentication**: JWT tokens (djangorestframework-simplejwt)
- **CORS**: django-cors-headers

### Frontend
- **HTML/CSS/JavaScript** (vanilla or Bootstrap for styling)
- **WebSocket Client**: JavaScript WebSocket API
- **Encryption**: TweetNaCl.js or libsodium.js

### Key Dependencies
```
Django==4.2
djangorestframework==3.14
djangorestframework-simplejwt==5.3
django-channels==4.0
django-cors-headers==4.1
pycryptodome==3.17
python-decouple==3.8
psycopg2-binary==2.9 (PostgreSQL)
channels-redis==4.1
```

---

## Database Schema

### User Model
- username (unique, CharField)
- email (unique, EmailField)
- password (hashed)
- public_key (TextField - for key exchange)
- created_at (DateTimeField)

### Chat Room Model
- name (CharField)
- participants (ManyToManyField to User)
- created_at (DateTimeField)
- is_direct (BooleanField - True for 1:1 chats)

### Message Model
- sender (ForeignKey to User)
- chat_room (ForeignKey to ChatRoom)
- encrypted_content (TextField - AES encrypted)
- timestamp (DateTimeField)
- is_edited (BooleanField)
- edited_at (DateTimeField, nullable)

### Session Key Model
- user (ForeignKey to User)
- chat_room (ForeignKey to ChatRoom)
- encrypted_session_key (TextField)
- created_at (DateTimeField)

---

## Implementation Phases

### Phase 1: Project Setup & Authentication
**Duration**: 2-3 hours

1. Initialize Django project structure
2. Configure settings (database, CORS, JWT)
3. Create User model with custom authentication
4. Implement JWT-based login/registration endpoints
5. Test authentication flow

**Deliverables**:
- API endpoints: /api/auth/register, /api/auth/login, /api/auth/logout
- JWT token generation and validation
- User profile endpoint

---

### Phase 2: Chat Infrastructure
**Duration**: 3-4 hours

1. Create ChatRoom and Message models
2. Build REST API endpoints:
   - Create chat room
   - List user's chat rooms
   - Fetch messages (paginated)
3. Integrate Django Channels for WebSocket
4. Configure message WebSocket consumer
5. Test message transmission (unencrypted first)

**Deliverables**:
- Database schema implementation
- REST API for chat room management
- WebSocket consumer for real-time messaging
- Message history retrieval

---

### Phase 3: Encryption Layer
**Duration**: 4-5 hours

1. Implement key generation (RSA/Curve25519)
2. Build key exchange mechanism:
   - Generate user public/private key pairs at registration
   - Implement secure key sharing between users
3. Implement AES encryption for messages:
   - Encrypt message before sending via WebSocket
   - Decrypt message on client side
4. Implement session key management
5. Test encryption/decryption flow

**Deliverables**:
- Key generation and storage
- Encryption/decryption utility functions
- Session key exchange mechanism
- End-to-end encrypted message transmission

---

### Phase 4: Frontend Development
**Duration**: 4-5 hours

1. Create login/registration page
2. Build chat room list interface
3. Implement chat window UI
4. Implement client-side encryption/decryption
5. WebSocket connection handling
6. Message display and input handling
7. User presence indicators

**Deliverables**:
- Responsive web interface
- Real-time message updates
- Encrypted message display
- User authentication UI

---

### Phase 5: Advanced Features (Optional)
**Duration**: 3-4 hours

1. Message reactions/emojis
2. File sharing (encrypted)
3. User typing indicators
4. Message read receipts
5. Conversation search (encrypted search)
6. User presence/online status

---

## Security Considerations

### Encryption Strategy
1. **Asymmetric (RSA/ECC)**: For initial key exchange
2. **Symmetric (AES-256)**: For message encryption
3. **Key Derivation**: Use PBKDF2 for password hashing

### Best Practices
- Store private keys securely (backend only)
- HTTPS/WSS only (never HTTP/WS in production)
- Rate limiting on authentication endpoints
- CSRF protection on forms
- Input validation and sanitization
- Message integrity verification (HMAC)

### No Server-Side Storage of Plaintext
- Server stores only encrypted messages
- Decryption happens only on client side
- Private keys never leave client-side (client-side decryption)

---

## File Structure

```
sakura/
├── backend/
│   ├── manage.py
│   ├── requirements.txt
│   ├── config/
│   │   ├── settings.py
│   │   ├── urls.py
│   │   ├── wsgi.py
│   │   └── asgi.py (Channels config)
│   ├── apps/
│   │   ├── users/
│   │   │   ├── models.py
│   │   │   ├── views.py
│   │   │   ├── serializers.py
│   │   │   ├── urls.py
│   │   │   └── utils.py (encryption utils)
│   │   └── chat/
│   │       ├── models.py
│   │       ├── views.py
│   │       ├── serializers.py
│   │       ├── urls.py
│   │       ├── consumers.py (WebSocket)
│   │       ├── routing.py
│   │       └── encryption.py
│   └── static/
│       ├── css/
│       ├── js/
│       │   └── encryption.js
│       └── files/
├── frontend/
│   ├── index.html
│   ├── login.html
│   ├── chat.html
│   ├── css/
│   │   └── style.css
│   └── js/
│       ├── app.js
│       ├── websocket.js
│       ├── encryption.js (client-side E2EE)
│       └── auth.js
├── improvement/
│   └── django-e2e-chat-app-plan.md
└── README.md
```

---

## Development Workflow

1. **Setup Phase**
   - Initialize Git repository
   - Create virtual environment
   - Install dependencies
   - Configure Django project

2. **Development Order**
   - Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5
   - Test each phase before moving to next
   - Use Postman/Thunder Client for API testing
   - Browser DevTools for frontend testing

3. **Testing Strategy**
   - Unit tests for encryption functions
   - API endpoint tests
   - WebSocket message flow tests
   - End-to-end encryption tests
   - Load testing for concurrent users

---

## Estimated Timeline
- **Total Duration**: 16-21 hours
- **Phase 1**: 2-3 hours
- **Phase 2**: 3-4 hours
- **Phase 3**: 4-5 hours
- **Phase 4**: 4-5 hours
- **Phase 5**: 3-4 hours

---

## Success Criteria

✅ Users can register and login securely
✅ Messages are encrypted end-to-end
✅ Real-time message delivery via WebSocket
✅ Users cannot read other users' messages (even server admins)
✅ Responsive and user-friendly interface
✅ No plaintext messages stored on server
✅ Secure key exchange mechanism
✅ Proper error handling and validation

---

## Next Steps

1. Review and approve this plan
2. Set up Django project structure
3. Create virtual environment and install dependencies
4. Begin Phase 1 implementation (Authentication)
5. Proceed sequentially through phases
