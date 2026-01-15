import { io, Socket } from 'socket.io-client';

const SOCKET_URL = 'http://localhost:3000';

let socket: Socket | null = null;

export const connectSocket = (token: string) => {
  if (socket?.connected) return socket;

  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: 5,
  });

  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export const sendMessage = (receiverId: string, content: string) => {
  if (socket?.connected) {
    socket.emit('message:send', { receiverId, content });
  }
};

export const markMessagesAsRead = (senderId: string) => {
  if (socket?.connected) {
    socket.emit('message:read', { senderId });
  }
};

export const startTyping = (receiverId: string) => {
  if (socket?.connected) {
    socket.emit('typing:start', { receiverId });
  }
};

export const stopTyping = (receiverId: string) => {
  if (socket?.connected) {
    socket.emit('typing:stop', { receiverId });
  }
};
