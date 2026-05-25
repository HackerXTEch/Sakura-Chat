# Requirements Document

## Introduction

Sakura is a beautiful real-time chat application focused on gorgeous conversations and a signature aesthetic experience. The platform emphasizes a soft, elegant, and animated user experience inspired by modern anime aesthetics and Apple-level smoothness. There is no feed, no stories, no discovery algorithm, and no social graph — just sign up, find friends by username, and have stunning real-time conversations in a cozy digital environment. The UI and animation quality is the star of the show.

## Glossary

- **Platform**: The Sakura chat application including frontend (Next.js with Tailwind CSS and Framer Motion) and backend (Node.js/Express) components
- **User**: A registered individual who has created an account on the Platform
- **Chat**: A real-time messaging conversation between two Users
- **Message**: A text, image, GIF, emoji, or sticker sent within a Chat
- **Profile**: A User's public-facing information including username, profile picture, and online status
- **Auth_Service**: The authentication component handling login, signup, password reset, and session management
- **Chat_Service**: The real-time messaging component handling message delivery, typing indicators, and presence status
- **Media_Service**: The component responsible for uploading, storing, and serving media files via Cloudinary
- **Socket_Server**: The Socket.IO server managing real-time WebSocket connections
- **Chat_Theme**: A customizable visual configuration for a Chat including background gradient, bubble style, and color scheme

## Requirements

### Requirement 1: User Registration and Authentication

**User Story:** As a new user, I want to create an account and log in securely, so that I can access the platform and maintain my identity in conversations.

#### Acceptance Criteria

1. WHEN a user submits a valid email, username (3–30 characters, alphanumeric and underscores only), and password (8–128 characters, containing at least one uppercase letter, one lowercase letter, one digit, and one special character), THE Auth_Service SHALL create a new account and return a JWT token within 2 seconds
2. WHEN a user submits valid login credentials, THE Auth_Service SHALL authenticate the user and return a JWT token with a defined expiration of 24 hours within 1 second
3. WHEN a user selects Google Authentication, THE Auth_Service SHALL initiate the OAuth2 flow and create or link the account upon successful Google authorization within 10 seconds
4. WHEN a user requests a password reset, THE Auth_Service SHALL send a reset link valid for 15 minutes to the registered email within 30 seconds
5. IF an invalid email format, a username that does not meet length or character requirements, or a duplicate username is submitted during registration, THEN THE Auth_Service SHALL reject the request and return an error message indicating the specific validation failure
6. IF an expired or invalid JWT token is presented, THEN THE Auth_Service SHALL reject the request and prompt re-authentication
7. IF the Google OAuth2 flow fails or is cancelled by the user, THEN THE Auth_Service SHALL redirect the user back to the login page and display an error message indicating the authentication was not completed
8. IF a user submits more than 5 failed login attempts within a 15-minute window, THEN THE Auth_Service SHALL temporarily lock the account for 15 minutes and return an error message indicating the lockout duration

### Requirement 2: User Profile Management

**User Story:** As a user, I want a simple profile with my username, profile picture, and online status, so that other users can identify me in conversations.

#### Acceptance Criteria

1. WHEN a user updates their profile information, THE Platform SHALL persist the changes to username (3-30 characters, alphanumeric and underscores only) and profile picture within 2 seconds
2. WHEN a user views another User's Profile, THE Platform SHALL display that User's online status as "online", "offline", or a last seen timestamp showing the relative time since the User was last active
3. WHEN a user uploads a profile picture, THE Media_Service SHALL accept images up to 5MB in JPEG, PNG, or WebP format with minimum dimensions of 100x100 pixels and store them via Cloudinary
4. THE Platform SHALL enforce username uniqueness across all Users with case-insensitive comparison
5. WHEN a user searches for another User by entering a username query of at least 2 characters, THE Platform SHALL return up to 20 Users whose username contains the query as a substring within 1 second
6. IF a user uploads a profile picture that exceeds 5MB or is not in JPEG, PNG, or WebP format, THEN THE Media_Service SHALL reject the upload and display an error message indicating the file size limit and accepted formats
7. IF a user attempts to set a username that is already taken (case-insensitive), THEN THE Platform SHALL reject the update and display an error message indicating the username is unavailable
8. IF a username search query returns no matching Users, THEN THE Platform SHALL display an empty-state message indicating no users were found

### Requirement 3: Real-Time Chat Messaging

**User Story:** As a user, I want to send and receive messages in real time, so that I can have smooth, instant conversations.

#### Acceptance Criteria

1. WHEN a user sends a text message of 1 to 5000 characters, THE Chat_Service SHALL deliver the message to the recipient within 500 milliseconds via the Socket_Server and display the message in chronological order in both participants' chat views
2. WHILE a user is typing in a Chat, THE Chat_Service SHALL broadcast a typing indicator to the other participant within 1 second of each keystroke, and SHALL remove the typing indicator if no keystroke is received for 5 seconds
3. WHEN a message appears in the recipient's visible chat viewport, THE Chat_Service SHALL update the message status to "seen" and notify the sender of the status change within 1 second
4. WHEN a user opens a Chat, THE Chat_Service SHALL display the other participant's current online or offline status in the Chat header, where "offline" is defined as no active Socket_Server connection for more than 30 seconds
5. WHEN a user sends a message while the recipient is offline, THE Chat_Service SHALL store the message in PostgreSQL and deliver all undelivered messages in chronological order when the recipient reconnects
6. WHEN a user replies to a specific message, THE Chat_Service SHALL link the reply to the original message and display the referenced message content above the reply
7. WHEN a user edits a sent message within 15 minutes of sending, THE Chat_Service SHALL update the message content for all participants and mark the message as "edited"
8. WHEN a user deletes a sent message, THE Chat_Service SHALL remove the message content for all participants and display a "message deleted" placeholder in place of the original message
9. IF a user attempts to send a message that is empty or exceeds 5000 characters, THEN THE Chat_Service SHALL reject the message and display an error message indicating the character limit constraint
10. IF the Socket_Server connection is lost while a user sends a message, THEN THE Chat_Service SHALL queue the message locally and retry delivery when the connection is re-established within 30 seconds, or display an error message indicating send failure if the connection is not restored within 30 seconds

### Requirement 4: Media Sharing in Chat

**User Story:** As a user, I want to share images, GIFs, emojis, and stickers in chat, so that I can express myself beyond text.

#### Acceptance Criteria

1. WHEN a user uploads an image in a Chat, THE Media_Service SHALL accept files up to 10MB in JPEG, PNG, WebP, or GIF format, generate a thumbnail preview with a maximum dimension of 300px on the longest side, and deliver the preview to the recipient within 2 seconds
2. WHEN a user selects a GIF from the picker, THE Chat_Service SHALL send the GIF as a message and render it inline in the conversation at a maximum width of 250px, maintaining the original aspect ratio
3. WHEN a user selects an emoji, THE Chat_Service SHALL send it as a message and render it at 24px when inline with text or 48px when sent as a standalone message
4. WHEN a user selects a sticker, THE Chat_Service SHALL send it as a message and render it at 120x120px
5. IF a media upload fails due to size or format violation, THEN THE Platform SHALL display an error message specifying the constraint that was violated and the allowed limit
6. IF a media upload fails due to a network interruption or service unavailability, THEN THE Platform SHALL display an error message indicating the failure reason and retain the selected file so the user can retry without re-selecting

### Requirement 5: Message Reactions

**User Story:** As a user, I want to react to messages with emojis, so that I can quickly respond without typing a full message.

#### Acceptance Criteria

1. WHEN a user adds an emoji reaction to a message, THE Chat_Service SHALL attach the reaction to the message, increment the count for that emoji, and display the updated reaction to all participants within 2 seconds
2. IF a user attempts to add the same emoji reaction they have already added to a message, THEN THE Chat_Service SHALL not create a duplicate and SHALL leave the existing reaction unchanged
3. WHEN a user removes their reaction from a message, THE Chat_Service SHALL remove the reaction, decrement the count for that emoji, and update the display for all participants within 2 seconds
4. WHEN the last reaction of a given emoji type is removed from a message, THE Chat_Service SHALL remove that emoji entry from the message's reaction display
5. THE Chat_Service SHALL display each unique emoji reaction on a message along with the count of users who added that reaction, up to a maximum of 20 unique emoji types per message
6. IF a user attempts to react to a message that has been deleted, THEN THE Chat_Service SHALL reject the reaction and display an error message indicating the message is no longer available

### Requirement 6: Chat Customization

**User Story:** As a user, I want to customize the appearance of my chats with themes, gradients, and bubble styles, so that each conversation feels personal and visually unique.

#### Acceptance Criteria

1. WHEN a user selects a Chat_Theme, THE Platform SHALL apply the chosen background gradient to the chat view for that User within 2 seconds of selection
2. WHEN a user changes the bubble style, THE Platform SHALL render all messages in that chat using the selected bubble shape and color scheme within 2 seconds of selection
3. THE Platform SHALL persist Chat_Theme preferences per chat per User so that customizations are retained across sessions, including app restarts and logouts
4. THE Platform SHALL apply Chat_Theme changes only to the User who set them, without affecting the other participant's view
5. THE Platform SHALL provide at least 5 background gradient options and at least 5 bubble style options for Chat_Theme customization
6. IF a user has not yet customized a chat, THEN THE Platform SHALL display the chat using the platform default theme
7. IF a previously saved Chat_Theme becomes unavailable, THEN THE Platform SHALL revert the affected chat to the platform default theme and display a notification indicating the theme was reset

### Requirement 7: Animated UI and Visual Experience

**User Story:** As a user, I want a smooth, animated, and visually stunning interface, so that using the app feels elegant, premium, and enjoyable.

#### Acceptance Criteria

1. THE Platform SHALL render page transitions using animated fade and slide effects with duration between 200ms and 500ms powered by Framer Motion
2. THE Platform SHALL display a looping sakura petal animation in the background of authentication pages, rendering between 5 and 15 petals at any given time with individual petal opacity between 0.2 and 0.6
3. WHEN a new message appears in a Chat, THE Platform SHALL animate the message bubble with a fade-in and slide-up effect completing within 150ms to 400ms
4. WHEN a user hovers over interactive elements, THE Platform SHALL scale the element between 1.02x and 1.08x using an elastic easing curve within 150ms to 300ms
5. WHILE a user is typing, THE Platform SHALL display an animated three-dot indicator to the other participant within 500ms of the first keystroke, and remove it within 1000ms after typing stops
6. THE Platform SHALL apply glassmorphism styling with a background blur radius between 8px and 20px and a background opacity between 0.1 and 0.4 to card components on authentication and chat list pages
7. IF the user has enabled a reduced-motion preference in their operating system, THEN THE Platform SHALL disable or replace all animated effects with instant state changes while preserving layout and content visibility
8. WHEN a user toggles dark mode, THE Platform SHALL transition all UI elements between light and dark color schemes using a smooth crossfade animation within 300ms and persist the preference across sessions

### Requirement 8: Responsive Design

**User Story:** As a user, I want the platform to work beautifully on all screen sizes, so that I can chat comfortably on desktop and mobile devices.

#### Acceptance Criteria

1. THE Platform SHALL render all content without horizontal scrollbar and without text or interactive elements being clipped or overlapping for viewport widths from 320px to 2560px
2. WHILE the viewport width is below 768px, THE Platform SHALL collapse the sidebar navigation into a bottom navigation bar
3. WHILE the viewport width is below 768px, THE Platform SHALL maintain tap targets of at least 44x44 pixels for all interactive elements
4. WHEN the viewport width changes across the 768px threshold, THE Platform SHALL transition between sidebar layout and bottom navigation layout within 300 milliseconds without loss of user context or input state
