# Lumis Chat Frontend

Minimal Vite React app to test the chat system.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Start development server:
```bash
npm run dev
```

The app will run on `http://localhost:3000`

## Features

- **Login** - Authenticate with backend
- **Real-time Chat** - Send/receive messages instantly
- **Online Status** - See who's online
- **Typing Indicator** - See when someone is typing

## Testing

1. Start backend:
```bash
cd ../lumis_backend
npm run dev
```

2. Start frontend:
```bash
npm run dev
```

3. Login with test credentials (create users via backend first)

4. Open multiple browser tabs/windows to test real-time features

## API Configuration

Backend URL: `http://localhost:5000/api`
Socket.IO URL: `http://localhost:5000`

Update in `src/services/api.ts` and `src/services/socket.ts` if different.
