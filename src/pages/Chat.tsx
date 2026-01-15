import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { chatAPI, userAPI } from '../services/api';
import { connectSocket, getSocket, sendMessage, startTyping, stopTyping, disconnectSocket, markMessagesAsRead } from '../services/socket';
import './Chat.css';

interface User {
  id: string;
  name: string;
  image?: string;
  lastMessage?: string;
  lastMessageTime?: string;
  unreadCount?: number;
}

interface Conversation {
  user: User;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
}

interface Message {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  isRead: boolean;
  timestamp: string;
}

export const Chat = () => {
  const { user, logout, token } = useAuth();
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [pendingMessages, setPendingMessages] = useState<Map<string, string>>(new Map());
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>();
  const socketRef = useRef<ReturnType<typeof getSocket>>(null);

  useEffect(() => {
    if (token && user) {
      const socket = connectSocket(token);
      socketRef.current = socket;
      setLoading(true);
      loadData('', 1);
    }

    return () => {
      disconnectSocket();
      socketRef.current = null;
    };
  }, [token, user]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;

    const handleMessageReceive = (data: Message) => {
      if (selectedUser && data.senderId === selectedUser.id) {
        setMessages((prev) => [...prev, data]);
        socketRef.current?.emit('message:receive:ack', { messageId: data.id, senderId: data.senderId });
      }
      setAllUsers((prev) =>
        prev.map((u) =>
          u.id === data.senderId
            ? { ...u, lastMessage: data.content, lastMessageTime: data.timestamp, unreadCount: (u.unreadCount || 0) + 1 }
            : u
        )
      );
    };

    const handleMessageDelivered = (data: { id: string; timestamp: string; senderId: string; senderName: string; content: string; isRead: boolean; receiverId: string }) => {
      setMessages((prev) => [...prev, { id: data.id, senderId: data.senderId, senderName: data.senderName, content: data.content, isRead: data.isRead, timestamp: data.timestamp }]);
      setAllUsers((prev) =>
        prev.map((u) =>
          u.id === data.receiverId
            ? { ...u, lastMessage: data.content, lastMessageTime: data.timestamp }
            : u
        )
      );
      setPendingMessages((prev) => {
        const next = new Map(prev);
        next.delete(data.id);
        return next;
      });
    };

    const handleMessageReadReceipt = () => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.senderId === user?.id ? { ...msg, isRead: true } : msg
        )
      );
    };

    const handleTypingIndicator = (data: { userId: string }) => {
      if (selectedUser && data.userId === selectedUser.id) {
        setTypingUsers((prev) => new Set([...prev, data.userId]));
      }
    };

    const handleTypingStopped = (data: { userId: string }) => {
      setTypingUsers((prev) => {
        const next = new Set(prev);
        next.delete(data.userId);
        return next;
      });
    };

    socket.on('message:receive', handleMessageReceive);
    socket.on('message:delivered', handleMessageDelivered);
    socket.on('message:read-receipt', handleMessageReadReceipt);
    socket.on('typing:indicator', handleTypingIndicator);
    socket.on('typing:stopped', handleTypingStopped);

    return () => {
      socket.off('message:receive', handleMessageReceive);
      socket.off('message:delivered', handleMessageDelivered);
      socket.off('message:read-receipt', handleMessageReadReceipt);
      socket.off('typing:indicator', handleTypingIndicator);
      socket.off('typing:stopped', handleTypingStopped);
    };
  }, [selectedUser, user?.id]);

  const loadData = async (search: string, page: number) => {
    try {
      const usersRes = await userAPI.getChatUsers(search, page, 10);
      const usersList = Array.isArray(usersRes.data.data.data) ? usersRes.data.data.data : [];
      setAllUsers(usersList);
      setTotalPages(usersRes.data.data.pagination?.pages || 1);
    } catch (error) {
      console.error('Failed to load data:', error);
      setAllUsers([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      setCurrentPage(1);
      setLoading(true);
      loadData(value, 1);
    }, 500);
  };

  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (currentPage > 1) {
      setLoading(true);
      loadData(searchQuery, currentPage);
    }
  }, [currentPage]);

  const selectUser = async (selectedUser: User) => {
    setSelectedUser(selectedUser);
    setMessages([]);
    setTypingUsers(new Set());

    try {
      const response = await chatAPI.getConversation(selectedUser.id);
      const msgs = Array.isArray(response.data.data) ? response.data.data : [];
      setMessages(msgs.map((m: any) => ({
        id: m.id,
        senderId: m.senderId,
        senderName: m.sender?.name || '',
        content: m.content,
        isRead: m.isRead,
        timestamp: m.createdAt,
      })));
      markMessagesAsRead(selectedUser.id);
      socketRef.current?.emit('message:receive:ack', { messageId: '', senderId: selectedUser.id });
      
      setAllUsers((prev) =>
        prev.map((u) =>
          u.id === selectedUser.id ? { ...u, unreadCount: 0 } : u
        )
      );
    } catch (error) {
      console.error('Failed to load conversation:', error);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !selectedUser || !user) return;

    const messageId = `${Date.now()}-${Math.random()}`;
    setPendingMessages((prev) => new Map(prev).set(messageId, messageId));

    sendMessage(selectedUser.id, input);
    setInput('');
    stopTyping(selectedUser.id);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
    if (selectedUser) {
      if (e.target.value.length > 0) {
        startTyping(selectedUser.id);
      } else {
        stopTyping(selectedUser.id);
      }
    }
  };

  if (!user) {
    return <div className="no-chat"><p>Loading...</p></div>;
  }

  return (
    <div className="chat-container">
      <div className="sidebar">
        <div className="sidebar-header">
          <h2>Lumis Chat</h2>
          <button onClick={logout} className="logout-btn">Logout</button>
        </div>

        <input
          type="text"
          placeholder="Search users..."
          onChange={(e) => handleSearchChange(e.target.value)}
          className="search-input"
        />

        <div className="conversations">
          {loading ? (
            <p>Loading...</p>
          ) : allUsers.length === 0 ? (
            <p style={{ padding: '20px', textAlign: 'center', color: '#999' }}>No users found</p>
          ) : (
            <>
              {allUsers.map((u) => (
                <div
                  key={u.id}
                  className={`conversation ${selectedUser?.id === u.id ? 'active' : ''} ${selectedUser?.id !== u.id && u.unreadCount ? 'has-unread' : ''}`}
                  onClick={() => selectUser(u)}
                >
                  <div className="conv-info">
                    <p className="conv-name">{u.name}</p>
                    {u.lastMessage && <p className="conv-last-msg">{u.lastMessage}</p>}
                  </div>
                  {selectedUser?.id !== u.id && u.unreadCount ? (
                    <span className="unread-badge">{u.unreadCount}</span>
                  ) : null}
                </div>
              ))}
              {totalPages > 1 && (
                <div className="pagination">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                  >
                    Prev
                  </button>
                  <span>{currentPage} / {totalPages}</span>
                  <button
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div className="chat-main">
        {selectedUser ? (
          <>
            <div className="chat-header">
              <h3>{selectedUser.name}</h3>
            </div>

            <div className="messages">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`message ${msg.senderId === user.id ? 'sent' : 'received'}`}
                >
                  <p className="message-content">{msg.content}</p>
                  <div className="message-footer">
                    <span className="message-time">
                      {new Date(msg.timestamp).toLocaleTimeString()}
                    </span>
                    {msg.senderId === user.id && (
                      <span className="read-status">
                        {pendingMessages.has(msg.id) ? '⏱' : msg.isRead ? '✓✓' : '✓'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
              {typingUsers.size > 0 && (
                <div className="typing-indicator">
                  <span></span><span></span><span></span>
                </div>
              )}
            </div>

            <form onSubmit={handleSendMessage} className="message-input">
              <input
                type="text"
                placeholder="Type a message..."
                value={input}
                onChange={handleInputChange}
              />
              <button type="submit">Send</button>
            </form>
          </>
        ) : (
          <div className="no-chat">
            <p>Select a user to start chatting</p>
          </div>
        )}
      </div>
    </div>
  );
};
