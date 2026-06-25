import React, { useEffect, useState, useRef } from 'react';
import { MessageSquare, Send, User, Loader2 } from 'lucide-react';
import { apiService } from '../services/api';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';

const MessagesPage: React.FC = () => {
  const { user } = useAuthStore();
  const [contacts, setContacts] = useState<any[]>([]);
  const [selectedContact, setSelectedContact] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [content, setContent] = useState('');
  
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pollTimerRef = useRef<any>(null);

  const fetchContacts = async () => {
    try {
      const data = await apiService.getContacts();
      setContacts(data);
      // Auto-select first contact if none selected
      if (data.length > 0 && !selectedContact) {
        setSelectedContact(data[0]);
      }
    } catch {
      toast.error('Failed to load contacts');
    } finally {
      setLoadingContacts(false);
    }
  };

  const fetchMessages = async (contactId: number, silent = false) => {
    if (!silent) setLoadingMessages(true);
    try {
      const data = await apiService.getMessages(contactId);
      setMessages(data);
      // Mark read
      await apiService.markMessagesRead(contactId);
    } catch {
      if (!silent) toast.error('Failed to load chat history');
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  };

  useEffect(() => {
    fetchContacts();
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  // Poll for messages when a contact is selected
  useEffect(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }

    if (selectedContact) {
      fetchMessages(selectedContact.id);
      
      // Setup polling every 4 seconds
      pollTimerRef.current = setInterval(() => {
        fetchMessages(selectedContact.id, true);
      }, 4000);
    } else {
      setMessages([]);
    }
  }, [selectedContact]);

  useEffect(() => {
    // Scroll to bottom on new messages
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !selectedContact) return;

    setSending(true);
    const text = content.trim();
    setContent('');

    try {
      const newMsg = await apiService.sendMessage({
        receiver_id: selectedContact.id,
        content: text,
      });
      // Append locally for instantaneous feel
      setMessages((prev) => [...prev, newMsg]);
    } catch {
      toast.error('Failed to send message');
      setContent(text); // Restore text
    } finally {
      setSending(false);
    }
  };

  const getInitials = (name: string) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs flex overflow-hidden max-w-6xl h-[calc(100vh-140px)] min-h-[500px]">
      
      {/* Sidebar Contacts */}
      <div className="w-1/3 border-r border-slate-200 flex flex-col bg-slate-50/50">
        <div className="p-4 border-b border-slate-200 bg-white">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <MessageSquare size={16} className="text-indigo-600" />
            <span>Conversations</span>
          </h2>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2 space-y-1">
          {loadingContacts ? (
            <div className="flex flex-col items-center justify-center h-40 text-slate-400 gap-2">
              <Loader2 className="animate-spin text-indigo-500" size={20} />
              <span className="text-xs font-semibold">Loading contacts...</span>
            </div>
          ) : contacts.length === 0 ? (
            <div className="p-8 text-center text-xs font-semibold text-slate-400">
              No contacts found
            </div>
          ) : (
            contacts.map((c) => {
              const isSelected = selectedContact?.id === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedContact(c)}
                  className={`w-full text-left p-3 rounded-xl flex items-center gap-3 transition-colors cursor-pointer border ${
                    isSelected
                      ? 'bg-indigo-50/70 border-indigo-100/80 shadow-xs'
                      : 'bg-white border-transparent hover:bg-white/80 hover:border-slate-100'
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-indigo-600/10 text-indigo-600 font-bold text-xs flex items-center justify-center flex-shrink-0">
                    {getInitials(c.name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-bold text-slate-700 truncate">{c.name}</span>
                      {c.unread_count > 0 && (
                        <span className="text-[9px] font-extrabold bg-indigo-600 text-white px-1.5 py-0.5 rounded-full">
                          {c.unread_count}
                        </span>
                      )}
                    </div>
                    <div className="text-[9px] font-bold text-indigo-600 uppercase tracking-wider mt-0.5">{c.role}</div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Chat Pane */}
      <div className="flex-1 flex flex-col bg-white">
        {selectedContact ? (
          <>
            {/* Header info */}
            <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50/30">
              <div className="flex items-center gap-3">
                <div className="w-8.5 h-8.5 rounded-xl bg-indigo-600 text-white font-bold text-xs flex items-center justify-center flex-shrink-0">
                  {getInitials(selectedContact.name)}
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-800">{selectedContact.name}</h3>
                  <span className="text-[9px] font-bold text-indigo-600 uppercase tracking-wider mt-0.5">{selectedContact.role}</span>
                </div>
              </div>
            </div>

            {/* Messages body */}
            <div className="flex-1 p-5 overflow-y-auto space-y-4 bg-slate-50/20">
              {loadingMessages ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-2">
                  <Loader2 className="animate-spin text-indigo-500" size={20} />
                  <span className="text-xs font-semibold">Loading messages...</span>
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400">
                  <MessageSquare size={32} className="opacity-30 mb-2 text-indigo-500" />
                  <p className="text-xs font-bold text-slate-500">No messages yet</p>
                  <p className="text-[10px] text-slate-400 font-semibold mt-0.5">Send a message to start the conversation.</p>
                </div>
              ) : (
                messages.map((m) => {
                  const isMe = m.sender_id === user?.id;
                  return (
                    <div
                      key={m.id}
                      className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[70%] p-3.5 rounded-2xl shadow-xs text-xs font-medium leading-relaxed ${
                          isMe
                            ? 'bg-indigo-600 text-white rounded-tr-none'
                            : 'bg-white text-slate-700 border border-slate-200/80 rounded-tl-none'
                        }`}
                      >
                        <div>{m.content}</div>
                        <div
                          className={`text-[8px] mt-1 text-right font-semibold ${
                            isMe ? 'text-indigo-200' : 'text-slate-400'
                          }`}
                        >
                          {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Composer */}
            <form onSubmit={handleSend} className="p-4 border-t border-slate-200 flex gap-3 items-center">
              <input
                type="text"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={`Type a message to ${selectedContact.name}...`}
                className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
              />
              <button
                type="submit"
                disabled={!content.trim() || sending}
                className="p-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-sm"
              >
                <Send size={15} />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
            <MessageSquare size={48} className="opacity-25 text-indigo-500 mb-3" />
            <p className="text-sm font-bold text-slate-600">Select a contact</p>
            <p className="text-xs text-slate-400 font-semibold mt-1">Start messaging your academic advisor or tutor</p>
          </div>
        )}
      </div>

    </div>
  );
};

export default MessagesPage;
