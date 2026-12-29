import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../../../../hooks/useAuth';
import communicationService from '../../services/communicationService';
import UserPicker from '../../../../components/UserPicker/UserPicker';
import './Messaging.css';

const Messaging = () => {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [messageLoading, setMessageLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showNewConversation, setShowNewConversation] = useState(false);
  const [newConversationData, setNewConversationData] = useState({
    participantIds: [],
    title: '',
  });
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    const loadConversations = async () => {
      try {
        setLoading(true);
        const response = await communicationService.getConversations();
        const list = Array.isArray(response?.data)
          ? response.data
          : response?.conversations || [];
        setConversations(list);
        setError(null);
      } catch (err) {
        console.error('Failed to load conversations:', err);
        setError(err?.response?.data?.message || 'Failed to load conversations');
        setConversations([]);
      } finally {
        setLoading(false);
      }
    };
    if (user) {
      loadConversations();
      const interval = setInterval(loadConversations, 30000);
      return () => clearInterval(interval);
    }
  }, [user]);

  useEffect(() => {
    const loadMessages = async () => {
      if (!selectedConversation) return;
      const id = selectedConversation._id || selectedConversation.id;
      try {
        setMessageLoading(true);
        const response = await communicationService.getConversation(id);
        const list = Array.isArray(response?.data)
          ? response.data
          : response?.messages || [];
        setMessages(list);
        setError(null);
      } catch (err) {
        console.error('Failed to load messages:', err);
        setError(err?.response?.data?.message || 'Failed to load messages');
        setMessages([]);
      } finally {
        setMessageLoading(false);
      }
    };
    loadMessages();
    const interval = setInterval(loadMessages, 5000);
    return () => clearInterval(interval);
  }, [selectedConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedConversation) return;
    try {
      const messageData = {
        conversationId: selectedConversation._id || selectedConversation.id,
        content: newMessage,
        senderId: user?._id || user?.id,
      };
      const response = await communicationService.sendMessage(messageData);
      if (response?.data) setMessages((prev) => [...prev, response.data]);
      setNewMessage('');
      setSuccess('Message sent successfully');
      setTimeout(() => setSuccess(null), 2000);
    } catch (err) {
      console.error('Failed to send message:', err);
      setError(err?.response?.data?.message || 'Failed to send message');
    }
  };

  const handleCreateConversation = async () => {
    if (!newConversationData.participantIds.length) {
      setError('Please select at least one participant');
      return;
    }
    try {
      setError(null);
      const response = await communicationService.createConversation(
        newConversationData.participantIds,
        newConversationData.title
      );
      const newConv = response?.data || response;
      setConversations((prev) => [...prev, newConv]);
      setShowNewConversation(false);
      setNewConversationData({ participantIds: [], title: '' });
      setSuccess('Conversation created successfully');
      setTimeout(() => setSuccess(null), 2000);
    } catch (err) {
      console.error('Failed to create conversation:', err);
      setError(err?.response?.data?.message || 'Failed to create conversation');
    }
  };

  const handleSearchMessages = async () => {
    if (!searchTerm.trim()) return;
    try {
      const id = selectedConversation?._id || selectedConversation?.id;
      const response = await communicationService.searchMessages(searchTerm, id);
      const results = Array.isArray(response?.data)
        ? response.data
        : response?.results || [];
      setMessages(results);
    } catch (err) {
      console.error('Search failed:', err);
      setError(err?.response?.data?.message || 'Search failed');
    }
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === today.toDateString()) {
      return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    }
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const isOwnMessage = (message) =>
    (message.senderId?._id || message.senderId?.id || message.senderId) ===
    (user?._id || user?.id);

  const participantName = (p) => p?.fullName || p?.name || 'Provider';
  const conversationTitle = (c) =>
    c.title && c.title.trim()
      ? c.title
      : c.participants?.map(participantName).join(', ') || 'Conversation';

  return (
    <div className="messaging-container">
      <div className="messaging-header">
        <h2>Secure Provider Communication</h2>
        <button
          className="btn-new-conversation"
          onClick={() => setShowNewConversation(!showNewConversation)}
        >
          + New Conversation
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="messaging-layout">
        <div className="conversations-sidebar">
          <div className="conversations-header">
            <input
              type="text"
              placeholder="Search conversations..."
              className="search-input"
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {loading ? (
            <div className="loading-state">Loading conversations...</div>
          ) : conversations.length === 0 ? (
            <div className="empty-state">
              <p>No conversations yet</p>
              <p className="text-muted">
                Start a new conversation to communicate with other providers
              </p>
            </div>
          ) : (
            <div className="conversations-list">
              {conversations
                .filter(
                  (conv) =>
                    conversationTitle(conv)
                      .toLowerCase()
                      .includes(searchTerm.toLowerCase()) ||
                    conv.participants?.some((p) =>
                      participantName(p)
                        .toLowerCase()
                        .includes(searchTerm.toLowerCase())
                    )
                )
                .map((conversation) => (
                  <div
                    key={conversation._id || conversation.id}
                    className={`conversation-item ${
                      (selectedConversation?._id || selectedConversation?.id) ===
                      (conversation._id || conversation.id)
                        ? 'active'
                        : ''
                    }`}
                    onClick={() => setSelectedConversation(conversation)}
                  >
                    <div className="conversation-info">
                      <h4>{conversationTitle(conversation)}</h4>
                      <p className="last-message">
                        {conversation.lastMessage || 'No messages yet'}
                      </p>
                    </div>
                    <div className="conversation-meta">
                      {conversation.unreadCount > 0 && (
                        <span className="unread-badge">
                          {conversation.unreadCount}
                        </span>
                      )}
                      <small>
                        {formatTime(
                          conversation.lastMessageTime || conversation.createdAt
                        )}
                      </small>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>

        <div className="messages-panel">
          {showNewConversation && (
            <div className="new-conversation-modal">
              <div className="modal-content">
                <h3>Start New Conversation</h3>
                <input
                  type="text"
                  placeholder="Conversation Title (optional)"
                  value={newConversationData.title}
                  onChange={(e) =>
                    setNewConversationData({
                      ...newConversationData,
                      title: e.target.value,
                    })
                  }
                  className="form-input"
                />
                <label className="form-label">Participants</label>
                <UserPicker
                  role="doctor"
                  multiple
                  value={newConversationData.participantIds}
                  onChange={(ids) =>
                    setNewConversationData({
                      ...newConversationData,
                      participantIds: ids,
                    })
                  }
                  placeholder="Search doctors by name or email..."
                />
                <div className="modal-buttons">
                  <button
                    className="btn-primary"
                    onClick={handleCreateConversation}
                  >
                    Create
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={() => setShowNewConversation(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          {selectedConversation ? (
            <>
              <div className="messages-header">
                <h3>{conversationTitle(selectedConversation)}</h3>
                <div className="search-messages">
                  <input
                    type="text"
                    placeholder="Search in this conversation..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="form-input"
                  />
                  <button onClick={handleSearchMessages} className="btn-search">
                    Search
                  </button>
                </div>
              </div>

              <div className="messages-list">
                {messageLoading ? (
                  <div className="loading-state">Loading messages...</div>
                ) : messages.length === 0 ? (
                  <div className="empty-state">
                    <p>No messages yet</p>
                    <p className="text-muted">
                      Start the conversation by sending a message
                    </p>
                  </div>
                ) : (
                  messages.map((message, index) => (
                    <div
                      key={message._id || message.id || index}
                      className={`message ${
                        isOwnMessage(message) ? 'sent' : 'received'
                      }`}
                    >
                      <div className="message-content">
                        <p className="message-sender">
                          {!isOwnMessage(message) &&
                            (message.sender?.fullName ||
                              message.sender?.name ||
                              message.senderId?.fullName ||
                              message.senderId?.name ||
                              'Provider')}
                        </p>
                        <p className="message-text">
                          {message.content || message.text}
                        </p>
                      </div>
                      <small className="message-time">
                        {formatTime(message.createdAt || message.timestamp)}
                      </small>
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              <div className="message-input-area">
                <textarea
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.ctrlKey && e.key === 'Enter') handleSendMessage();
                  }}
                  placeholder="Type your message... (Ctrl+Enter to send)"
                  className="message-input"
                  rows="3"
                />
                <button
                  onClick={handleSendMessage}
                  disabled={!newMessage.trim()}
                  className="btn-send"
                >
                  Send Message
                </button>
              </div>
            </>
          ) : (
            <div className="no-conversation-selected">
              <div className="empty-state">
                <p>Select a conversation to start messaging</p>
                <p className="text-muted">
                  Or create a new one to communicate with other healthcare providers
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Messaging;