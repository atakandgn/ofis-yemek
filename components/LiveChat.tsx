import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../constants';
import { toast } from 'react-toastify';
import PopConfirm from './PopConfirm'; // Componentin doğru yolda olduğundan emin ol

const API_URL = API_BASE_URL;

interface ChatMessage {
    id: number;
    userId: number;
    username: string;
    message: string;
    createdAt: string;
    isEdited?: number;
}

interface LiveChatProps {
    sseMessages?: ChatMessage[];
}

const LiveChat: React.FC<LiveChatProps> = ({ sseMessages = [] }) => {
    const { user, token } = useAuth();
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const [sending, setSending] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const chatContainerRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const editInputRef = useRef<HTMLInputElement>(null);

    const [editingId, setEditingId] = useState<number | null>(null);
    const [editValue, setEditValue] = useState('');
    const [currentTime, setCurrentTime] = useState(new Date());
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const messagesRef = useRef<ChatMessage[]>([]);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [activeEmojiCat, setActiveEmojiCat] = useState(0);
    const emojiPickerRef = useRef<HTMLDivElement>(null);

    // messagesRef'i güncel tut
    useEffect(() => { messagesRef.current = messages; }, [messages]);

    // Bildirim izni iste
    useEffect(() => {
        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }, []);

    // Web Audio API ile mesaj bildirim sesi (iki tonlu ding)
    const playNotificationSound = useCallback(() => {
        try {
            const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
            const ctx = new AudioCtx();

            const playTone = (freq: number, startTime: number, duration: number, peakGain = 0.35) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, startTime);
                gain.gain.setValueAtTime(0, startTime);
                gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.01);
                gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
                osc.start(startTime);
                osc.stop(startTime + duration);
            };

            // İlk ton: yüksek (D6)
            playTone(1174.66, ctx.currentTime, 0.18);
            // İkinci ton: biraz daha düşük (A5) — hafif gecikmeyle
            playTone(880, ctx.currentTime + 0.15, 0.28, 0.28);
        } catch (_) { /* desteklenmiyorsa sessizce geç */ }
    }, []);

    // Sekme başlığı yanıp sönme (unread mesaj varken)
    useEffect(() => {
        const originalTitle = 'ETE Foody Office';
        if (unreadCount === 0 || isOpen) {
            document.title = originalTitle;
            return;
        }
        let toggle = true;
        const iv = setInterval(() => {
            document.title = toggle
                ? `💬 ${unreadCount} yeni mesaj!`
                : originalTitle;
            toggle = !toggle;
        }, 900);
        return () => {
            clearInterval(iv);
            document.title = originalTitle;
        };
    }, [unreadCount, isOpen]);

    // Periyodik zaman güncellemesi (1 dakikalık düzenleme süresini canlı takip etmek için)
    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 10000); // 10 saniyede bir
        return () => clearInterval(timer);
    }, []);

    // Mesajları yükle
    const loadMessages = useCallback(async () => {
        try {
            const res = await fetch(`${API_URL}/chat?limit=50`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setMessages(data);
            }
        } catch (error) {
            console.error('Chat mesajları yüklenemedi:', error);
        }
    }, [token]);

    // Panel açıldığında mesajları yükle
    useEffect(() => {
        if (isOpen) {
            loadMessages();
            setUnreadCount(0);
            setTimeout(() => inputRef.current?.focus(), 300);
        }
    }, [isOpen, loadMessages]);

    // SSE'den gelen mesajları dinle
    useEffect(() => {
        if (sseMessages.length > 0) {
            const latestMsg = sseMessages[sseMessages.length - 1];
            const isNew = !messagesRef.current.find(m => m.id === latestMsg.id);
            const isFromMe = latestMsg.userId === user?.id;

            setMessages(prev => {
                const exists = prev.find(m => m.id === latestMsg.id);
                if (exists) {
                    // Var olan mesaj güncellendi (düzenleme)
                    return prev.map(m =>
                        m.id === latestMsg.id ? { ...m, ...latestMsg } : m
                    );
                }
                // Yeni mesaj
                if (!isOpen) {
                    setUnreadCount(c => c + 1);
                }
                return [...prev, latestMsg];
            });

            // Başkasından gelen yeni mesaj → ses + bildirim
            if (isNew && !isFromMe) {
                playNotificationSound();
                if (!isOpen && 'Notification' in window && Notification.permission === 'granted') {
                    const body = latestMsg.message.length > 100
                        ? latestMsg.message.slice(0, 100) + '…'
                        : latestMsg.message;
                    new Notification(`💬 ${latestMsg.username}`, {
                        body,
                        icon: '/ico-removebg-preview.png',
                        tag: `chat-${latestMsg.id}`,
                        silent: true, // Ses kendimiz çalıyoruz
                    });
                }
            }
        }
    }, [sseMessages, isOpen, playNotificationSound, user?.id]);

    // Otomatik scroll
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Emoji picker dışarı tıklama
    useEffect(() => {
        if (!showEmojiPicker) return;
        const handleEmojiOutside = (e: MouseEvent) => {
            if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target as HTMLElement)) {
                setShowEmojiPicker(false);
            }
        };
        document.addEventListener('mousedown', handleEmojiOutside);
        return () => document.removeEventListener('mousedown', handleEmojiOutside);
    }, [showEmojiPicker]);

    // Dışarı tıklama
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            const target = e.target as HTMLElement;

            // EKLENEN KISIM: Eğer tıklanan yer PopConfirm'in içindeyse işlemi iptal et (kapatma)
            if (target.closest('.popconfirm-content')) {
                return;
            }

            if (
                panelRef.current && !panelRef.current.contains(target) &&
                buttonRef.current && !buttonRef.current.contains(target)
            ) {
                setIsOpen(false);
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isOpen]);


    // Mesaj gönder
    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newMessage.trim() || sending) return;

        setSending(true);
        try {
            const res = await fetch(`${API_URL}/chat`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ message: newMessage.trim() })
            });
            if (res.ok) {
                setNewMessage('');
                inputRef.current?.focus();
            }
        } catch (error) {
            console.error('Mesaj gönderilemedi:', error);
        } finally {
            setSending(false);
        }
    };

    // Mesaj düzenle
    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingId || !editValue.trim() || sending) return;

        setSending(true);
        try {
            const res = await fetch(`${API_URL}/chat/${editingId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ message: editValue.trim() })
            });

            if (res.ok) {
                // Local state'i anında güncelle (F5 gerektirmeden)
                setMessages(prev =>
                    prev.map(m =>
                        m.id === editingId
                            ? { ...m, message: editValue.trim(), isEdited: 1 }
                            : m
                    )
                );
                setEditingId(null);
                setEditValue('');
            } else {
                const data = await res.json();
                toast.error(data.error || 'Mesaj güncellenemedi');
                setEditingId(null);
            }
        } catch (error) {
            console.error('Mesaj güncellenemedi:', error);
            toast.error('Mesaj güncellenemedi');
        } finally {
            setSending(false);
        }
    };

    // SİLME İŞLEMİ GÜNCELLENDİ: window.confirm kaldırıldı
    const handleDelete = async (msg: ChatMessage) => {
        if (!user || user.role !== 'admin') return;

        setDeletingId(msg.id);
        try {
            const res = await fetch(`${API_URL}/chat/${msg.id}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (res.ok) {
                setMessages(prev => prev.filter(m => m.id !== msg.id));
            } else {
                const data = await res.json();
                toast.error(data.error || 'Mesaj silinemedi');
            }
        } catch (error) {
            console.error('Mesaj silinemedi:', error);
            toast.error('Mesaj silinemedi');
        } finally {
            setDeletingId(null);
        }
    };

    const startEditing = (msg: ChatMessage) => {
        setEditingId(msg.id);
        setEditValue(msg.message);
        setTimeout(() => editInputRef.current?.focus(), 100);
    };

    // Zaman formatla
    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    };

    // Tarih formatla
    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        const today = new Date();
        const diffTime = Math.abs(today.getTime() - date.getTime());
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        if (date.toDateString() === today.toDateString()) return 'Bugün';

        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        if (date.toDateString() === yesterday.toDateString()) return 'Dün';

        if (diffDays < 7) {
            return `${diffDays} gün önce`;
        }

        return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
    };

    // Mesajları tarihe göre grupla
    const groupedMessages = messages.reduce((groups, msg) => {
        const date = formatDate(msg.createdAt);
        if (!groups[date]) groups[date] = [];
        groups[date].push(msg);
        return groups;
    }, {} as Record<string, ChatMessage[]>);

    // Kullanıcı rengi — username'e göre sabit renk
    const getUserColor = (username: string) => {
        let hash = 0;
        for (let i = 0; i < username.length; i++) {
            hash = username.charCodeAt(i) + ((hash << 5) - hash);
        }
        const colors = [
            'text-indigo-600 dark:text-indigo-400',
            'text-violet-600 dark:text-violet-400',
            'text-rose-600 dark:text-rose-400',
            'text-emerald-600 dark:text-emerald-400',
            'text-amber-600 dark:text-amber-400',
            'text-cyan-600 dark:text-cyan-400',
            'text-pink-600 dark:text-pink-400',
            'text-teal-600 dark:text-teal-400',
        ];
        return colors[Math.abs(hash) % colors.length];
    };

    const getUserBg = (username: string) => {
        let hash = 0;
        for (let i = 0; i < username.length; i++) {
            hash = username.charCodeAt(i) + ((hash << 5) - hash);
        }
        const colors = [
            'bg-indigo-600', 'bg-violet-600', 'bg-rose-600', 'bg-emerald-600',
            'bg-amber-600', 'bg-cyan-600', 'bg-pink-600', 'bg-teal-600',
        ];
        return colors[Math.abs(hash) % colors.length];
    };

const EMOJI_CATEGORIES = [
    { 
        icon: '😀', 
        name: 'Yüzler ve Duygular',
        emojis: [
            '😀','😁','😂','🤣','😃','😄','😅','😆','😉','😊','😋','😎','😍','😘','🥰','😗','😙','😚','☺️','🙂','🤗','🤩','🤔','🤨','😐','😑','😶','🙄','😏','😣','😥','😮','🤐','😯','😪','😫','🥱','😴','😌','😛','😜','😝','🤤','😒','😓','😔','😕','🙃','🤑','😲','☹️','🙁','😖','😞','😟','😤','😢','😭','😦','😧','😨','😩','🤯','😬','😰','😱','🥵','🥶','😳','🤪','😵','😵‍💫','🥴','😠','😡','🤬','😷','🤒','🤕','🤢','🤮','🤧','😇','🥳','🥸','🥺','🤠','🤡','👹','👺','👻','💀','☠️','👽','👾','🤖','💩','😺','😸','😹','😻','😼','😽','🙀','😿','😾','🙈','🙉','🙊','💋','💌','💘','💝','💖','💗','💓','💞','💕','💟','❣️','💔','❤️‍🔥','❤️‍🩹','❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎'
        ] 
    },
    { 
        icon: '👍', 
        name: 'El Hareketleri ve Vücut',
        emojis: [
            '👋','🤚','🖐️','✋','🖖','👌','🤌','🤏','✌️','🤞','🤟','🤘','🤙','👈','👉','👆','🖕','👇','☝️','👍','👎','✊','👊','🤛','🤜','👏','🙌','👐','🤲','🤝','🙏','✍️','💅','🤳','💪','🦾','🦵','🦿','🦶','👣','👂','🦻','👃','🧠','🫀','🫁','🦷','🦴','👀','👁️','👅','👄','🫦','👶','👧','🧒','👦','👩','🧑','👨','👩‍🦱','🧑‍🦱','👨‍🦱','👩‍🦰','🧑‍🦰','👨‍🦰','👱‍♀️','👱','👱‍♂️','👩‍🦳','🧑‍🦳','👨‍🦳','👩‍🦲','🧑‍🦲','👨‍🦲','🧔‍♀️','🧔','🧔‍♂️','👵','🧓','👴','👲','👳‍♀️','👳','👳‍♂️','🧕','👼','👸','🤴','👰','🤵','🦸‍♀️','🦸','🦸‍♂️','🦹‍♀️','🦹','🦹‍♂️','🎅','🤶','🧙‍♀️','🧙','🧙‍♂️','🧚‍♀️','🧚','🧚‍♂️','🧛‍♀️','🧛','🧛‍♂️','🧜‍♀️','🧜','🧜‍♂️','🧝‍♀️','🧝','🧝‍♂️','🧞‍♀️','🧞','🧞‍♂️','🧟‍♀️','🧟','🧟‍♂️'
        ] 
    },
    { 
        icon: '🍕', 
        name: 'Yiyecek ve İçecek',
        emojis: [
            '🍏','🍎','🍐','🍊','🍋','🍌','🍉','🍇','🍓','🫐','🍈','🍒','🍑','🥭','🍍','🥥','🥝','🍅','🍆','🥑','🥦','🥬','🥒','🌶️','🫑','🌽','🥕','🫒','🧄','🍄','🥜','🫘','🌰','🍞','🥐','🥖','🫓','🥨','🥞','🧀','🍖','🍗','🥩','🥓','🍔','🍟','🍕','🌭','🥪','🌮','🫔','🥙','🧆','🍳','🥘','🍲','🥣','🥗','🍿','🧈','🧂','🥫','🍱','🍙','🍚','🍛','🍜','🍝','🍠','🍢','🍤','🍦','🍧','🍨','🍩','🍪','🎂','🍰','🧁','🥧','🍫','🍬','🍭','🍮','🍯','🍼','🥛','🫖','🍵','🍶','🍾','🍷','🍸','🍹','🍺','🍻','🥂','🥃','🥤','🧋','🧃','🧉','🧊'
        ] 
    },
    { 
        icon: '🌍', 
        name: 'Doğa ve Hayvanlar',
        emojis: [
            '🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐽','🐸','🐵','🐒','🦍','🦧','🐕','🐩','🐺','🦝','🐈','🐅','🐆','🐴','🐎','🦄','🦓','🦌','🦬','🐂','🐃','🐄','🐖','🐗','🐽','🐏','🐑','🐐','🐪','🐫','🦙','🦒','🐘','🦣','🦏','🦛','🐁','🐀','🐇','🐿️','🦫','🦇','🦥',,'🐾','🐣','🍀','🌸','🌵','🍄'
        ] 
    },
    { 
        icon: '💻', 
        name: 'Nesneler ve Teknoloji',
        emojis: [
            '⌚','📱','📲','💻','⌨️','🖥️','🖨️','🖱️','🖲️','🕹️','🗜️','💽','💾','💿','📀','📼','📷','📸','📹','🎥','📽️','🎞️','📞','☎️','📟','📠','📺','🎙️','🎚️','🎛️','🧭','⏲️','⏰','🕰️','⌛','⏳','📡','🔋','🔌','💡','🧯','💸','💵','💴','💶','💷','💰','💳','💎','⚖️','⚒️','🛠️','🧿','🛎️','🗝️','🎉'
        ] 
    },
    { 
        icon: '🚗', 
        name: 'Seyahat ve Yerler',
        emojis: [
            '🚗','🚕','🚙','🚌','🚎','🏎️','🚓','🚑','🚒','🚐','🛻','🚚','🚛','🚜','🏍️','🛵','🚲','🛴','🛹','🛼','🚏','🛣️','🛤️','⛽','🚨','🚥','🚦','🛑','🚧','⚓','⛵','🛶','🚤','🛳️','🛫','🛬','🪂','💺','🚁','🚟','🚠','🚡','🚀','🛸','🪐','🌠','🌌','☀️','🌤️','⛅','🌥️','🌦️','🌧️','⛈️','🌩️','🌨️','❄️','☃️','🌬️','💨','🌪️','🌫️','🌊','🏔️','⛰️','🌋','🗻','🏕️','🏖️','🏘️','🏠','🏡','🏢','🏣',
        ] 
    }
];

    const insertEmoji = (emoji: string) => {
        const input = inputRef.current;
        if (!input) {
            setNewMessage(prev => prev + emoji);
            return;
        }
        const start = input.selectionStart ?? newMessage.length;
        const end = input.selectionEnd ?? newMessage.length;
        const updated = newMessage.slice(0, start) + emoji + newMessage.slice(end);
        setNewMessage(updated);
        requestAnimationFrame(() => {
            input.focus();
            const pos = start + [...emoji].length;
            input.setSelectionRange(pos, pos);
        });
    };

    return (
        <>
            {/* Backdrop */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-black/30 backdrop-blur-sm z-[996] animate-backdrop-fade"
                    onClick={() => setIsOpen(false)}
                />
            )}

            {/* Float Chat Button */}
            <div ref={buttonRef} className="fixed bottom-6 right-6 z-[1000]">
                {/* Ping halkası - okunmamış mesaj varken */}
                {!isOpen && unreadCount > 0 && (
                    <>
                        <span className="absolute inset-0 rounded-2xl animate-ping bg-emerald-400 opacity-60" />
                        <span className="absolute inset-0 rounded-2xl animate-ping bg-emerald-300 opacity-30" style={{ animationDelay: '0.3s' }} />
                    </>
                )}
                <button
                    onClick={() => setIsOpen(!isOpen)}
                    className={`relative w-14 h-14 rounded-2xl shadow-2xl flex items-center justify-center transition-all duration-300 group ${
                        isOpen
                            ? 'bg-rose-500 hover:bg-rose-600 scale-95'
                            : unreadCount > 0
                                ? 'bg-gradient-to-br from-emerald-400 to-teal-500 hover:from-emerald-500 hover:to-teal-600 scale-110 shadow-emerald-400/60'
                                : 'bg-gradient-to-br from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 hover:scale-110 hover:shadow-emerald-300/50 dark:hover:shadow-emerald-900/50'
                    }`}
                    title="Sohbet"
                >
                    {isOpen ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    ) : (
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className={`h-6 w-6 text-white transition-transform ${
                                unreadCount > 0 ? 'animate-chat-bounce' : 'group-hover:scale-110'
                            }`}
                            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                    )}
                    {/* Unread Badge */}
                    {!isOpen && unreadCount > 0 && (
                        <span className="absolute -top-2 -right-2 min-w-[22px] h-[22px] bg-rose-500 text-white text-[10px] font-extrabold rounded-full flex items-center justify-center px-1 animate-scale-in shadow-lg border-2 border-white dark:border-zinc-900">
                            {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                    )}
                </button>
            </div>

            {/* Chat Panel */}
            {isOpen && (
                <div
                    ref={panelRef}
                    className="fixed bottom-[88px] left-4 right-4 sm:left-auto sm:right-6 z-[997] sm:w-[420px] h-[min(600px,calc(100dvh-7rem))] bg-white dark:bg-zinc-800 rounded-3xl shadow-2xl shadow-slate-300/50 dark:shadow-none border border-slate-100 dark:border-zinc-700 animate-payment-slide-up transition-colors duration-300 flex flex-col overflow-hidden"
                >
                    {/* Chat Header */}
                    <div className="px-5 py-4 bg-gradient-to-br from-emerald-500 to-teal-600 relative overflow-hidden flex-shrink-0">
                        <div className="absolute top-0 right-0 -mr-6 -mt-6 w-20 h-20 bg-white/10 rounded-full blur-2xl" />
                        <div className="relative flex items-center gap-3">
                            <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z" />
                                </svg>
                            </div>
                            <div>
                                <h3 className="text-base font-extrabold text-white leading-none">Ofis Sohbet</h3>
                                <p className="text-[11px] text-emerald-100 font-medium mt-0.5">
                                    {messages.length} mesaj
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border-b border-amber-100/60 dark:border-amber-800/30 px-4 py-2.5 flex items-center gap-3 flex-shrink-0 shadow-sm relative z-10">
                        <div className="w-7 h-7 rounded-full bg-amber-100 dark:bg-amber-800/50 flex items-center justify-center flex-shrink-0 shadow-inner">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-amber-600 dark:text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                        </div>
                        <p className="text-[11px] text-amber-800 dark:text-amber-300 font-medium leading-relaxed">
                            Lütfen sohbet esnasında karşılıklı saygıya ve profesyonel iletişim kurallarına dikkat edelim. ✨
                        </p>
                    </div>

                    {/* Messages */}
                    <div
                        ref={chatContainerRef}
                        className="flex-1 overflow-y-auto px-4 py-3 space-y-1 scroll-smooth custom-scrollbar"
                    >
                        {messages.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-center">
                                <div className="w-16 h-16 bg-slate-100 dark:bg-zinc-700 rounded-2xl flex items-center justify-center mb-3">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-slate-300 dark:text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                    </svg>
                                </div>
                                <p className="text-slate-400 dark:text-zinc-500 text-sm font-medium">Henüz mesaj yok</p>
                                <p className="text-slate-300 dark:text-zinc-600 text-xs mt-1">Sohbeti başlatan ilk siz olun! 🎉</p>
                            </div>
                        ) : (
                            (Object.entries(groupedMessages) as [string, ChatMessage[]][]).map(([date, msgs]) => (
                                <div key={date}>
                                    {/* Date Separator */}
                                    <div className="flex items-center justify-center my-6 relative">
                                        <div className="absolute inset-0 flex items-center">
                                            <div className="w-full border-t border-slate-100 dark:border-zinc-700"></div>
                                        </div>
                                        <span className="relative px-3 py-1 bg-slate-50 dark:bg-zinc-800 text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-widest rounded-full border border-slate-100 dark:border-zinc-700 shadow-sm">
                                            {date}
                                        </span>
                                    </div>

                                    {msgs.map((msg, idx) => {
                                        const isMe = msg.userId === user?.id;
                                        const isAdmin = user?.role === 'admin';
                                        const isWithinEditWindow = currentTime.getTime() - new Date(msg.createdAt).getTime() < 60000;
                                        const canEditMessage = isAdmin || (isMe && isWithinEditWindow);
                                        const prevMsg = idx > 0 ? msgs[idx - 1] : null;
                                        const showName = !prevMsg || prevMsg.userId !== msg.userId;

                                        return (
                                            <div
                                                key={msg.id}
                                                className={`flex ${isMe ? 'justify-end' : 'justify-start'} ${showName ? 'mt-3' : 'mt-0.5'}`}
                                            >
                                                <div className={`max-w-[80%] ${isMe ? 'items-end' : 'items-start'} group/msg relative`}>
                                                   {/* Username */}
                                                    {!isMe && showName && (
                                                        <div className="flex items-center gap-1.5 mb-1 ml-1 max-w-[200px]"> {/* Maksimum genişlik eklendi */}
                                                            <div className={`w-5 h-5 flex-shrink-0 rounded-md ${getUserBg(msg.username)} flex items-center justify-center`}> {/* flex-shrink-0 eklendi */}
                                                                <span className="text-[9px] font-bold text-white uppercase">
                                                                    {msg.username.charAt(0)}
                                                                </span>
                                                            </div>
                                                            <span 
                                                                className={`text-[11px] font-bold ${getUserColor(msg.username)} truncate block`} 
                                                                title={msg.username} 
                                                            >
                                                                {msg.username}
                                                            </span>
                                                        </div>
                                                    )}
                                                   {/* --- AKSİYON BUTONLARI (DÜZENLE & SİL) --- */}
                                                    {!editingId && (canEditMessage || user?.role === 'admin') && (
                                                        <div className={`absolute top-1/2 -translate-y-1/2 flex items-center gap-1 opacity-0 group-hover/msg:opacity-100 transition-all ${isMe ? 'right-full mr-2' : 'left-full ml-2'}`}>
                                                            
                                                            {/* Edit Button */}
                                                            {canEditMessage && (
                                                                <button
                                                                    onClick={() => startEditing(msg)}
                                                                    type="button"
                                                                    className="p-1.5 text-slate-400 hover:text-indigo-500 transition-all rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-700"
                                                                    title="Düzenle"
                                                                >
                                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                                                    </svg>
                                                                </button>
                                                            )}

                                                            {/* Delete Button */}
                                                            {user?.role === 'admin' && (
                                                                <PopConfirm
                                                                    title="Mesajı Sil"
                                                                    description={`"${msg.username}" adlı kullanıcının mesajı silinecek. Emin misiniz?`}
                                                                    onConfirm={() => handleDelete(msg)}
                                                                    confirmText="Sil"
                                                                    cancelText="Vazgeç"
                                                                    variant="danger"
                                                                >
                                                                    <button
                                                                        type="button"
                                                                        disabled={deletingId === msg.id}
                                                                        className="p-1.5 text-slate-400 hover:text-rose-500 transition-all rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-700 disabled:opacity-40"
                                                                        title="Mesajı Sil"
                                                                    >
                                                                        {deletingId === msg.id ? (
                                                                            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                                                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                                                            </svg>
                                                                        ) : (
                                                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7h6m-7 0V5a1 1 0 011-1h4a1 1 0 011 1v2" />
                                                                            </svg>
                                                                        )}
                                                                    </button>
                                                                </PopConfirm>
                                                            )}
                                                        </div>
                                                    )}
                                                    {/* ------------------------------------------- */}

                                                    {/* Bubble or Edit Input */}
                                                    {editingId === msg.id ? (
                                                        <form onSubmit={handleUpdate} className="min-w-[200px]">
                                                            <input
                                                                ref={editInputRef}
                                                                type="text"
                                                                value={editValue}
                                                                onChange={(e) => setEditValue(e.target.value)}
                                                                className="w-full px-3 py-1.5 bg-white dark:bg-zinc-800 border-2 border-indigo-500 rounded-xl text-sm focus:outline-none shadow-lg dark:text-white"
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Escape') setEditingId(null);
                                                                }}
                                                            />
                                                            <div className="flex justify-end gap-2 mt-1 px-1">
                                                                <button type="button" onClick={() => setEditingId(null)} className="text-[10px] font-bold text-slate-400 hover:text-slate-600">İptal (Esc)</button>
                                                                <button type="submit" className="text-[10px] font-bold text-indigo-500 hover:text-indigo-600">Kaydet (Enter)</button>
                                                            </div>
                                                        </form>
                                                    ) : (
                                                        <div
                                                            className={`px-3.5 py-2 rounded-2xl text-sm leading-relaxed break-words shadow-sm relative ${isMe
                                                                ? 'bg-gradient-to-br from-indigo-500 to-violet-500 text-white rounded-br-md shadow-indigo-200/50 dark:shadow-none'
                                                                : 'bg-slate-100 dark:bg-zinc-700 text-slate-800 dark:text-zinc-200 rounded-bl-md shadow-slate-100 dark:shadow-none'
                                                                }`}
                                                        >
                                                            <p>{msg.message}</p>
                                                            <div className="flex items-center justify-end gap-1.5 mt-1 border-t border-black/5 dark:border-white/5 pt-1">
                                                                {msg.isEdited === 1 && (
                                                                    <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-md ${isMe ? 'bg-white/20 text-indigo-50' : 'bg-slate-200 dark:bg-zinc-600 text-slate-500 dark:text-zinc-400'}`}>DÜZENLENDİ</span>
                                                                )}
                                                                <p className={`text-[9px] font-medium ${isMe ? 'text-indigo-100' : 'text-slate-400 dark:text-zinc-500'}`}>
                                                                    {formatTime(msg.createdAt)}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ))
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Input */}
                    <form onSubmit={handleSend} className="px-4 py-3 border-t border-slate-100 dark:border-zinc-700 bg-white dark:bg-zinc-800 flex-shrink-0 relative">
                        {/* Emoji Picker Panel */}
                        {showEmojiPicker && (
                            <div
                                ref={emojiPickerRef}
                                className="absolute bottom-full mb-2 left-3 right-3 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-600 rounded-2xl shadow-2xl shadow-slate-200/50 dark:shadow-zinc-900/80 overflow-hidden z-20"
                            >
                                {/* Kategori sekmeleri */}
                                <div className="flex border-b border-slate-100 dark:border-zinc-700">
                                    {EMOJI_CATEGORIES.map((cat, i) => (
                                        <button
                                            key={i}
                                            type="button"
                                            onMouseDown={(e) => { e.preventDefault(); setActiveEmojiCat(i); }}
                                            className={`flex-1 py-2 text-lg transition-colors ${
                                                activeEmojiCat === i
                                                    ? 'bg-emerald-50 dark:bg-emerald-900/30'
                                                    : 'hover:bg-slate-50 dark:hover:bg-zinc-700/50'
                                            }`}
                                        >
                                            {cat.icon}
                                        </button>
                                    ))}
                                </div>
                                {/* Emoji Izgarası */}
                                <div className="p-2 grid grid-cols-8 gap-0.5 max-h-[168px] overflow-y-auto custom-scrollbar">
                                    {EMOJI_CATEGORIES[activeEmojiCat].emojis.map((emoji, i) => (
                                        <button
                                            key={i}
                                            type="button"
                                            onMouseDown={(e) => { e.preventDefault(); insertEmoji(emoji); }}
                                            className="w-9 h-9 flex items-center justify-center text-xl rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-700 transition-colors"
                                        >
                                            {emoji}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                        <div className="flex items-center gap-2">
                            {/* Emoji Butonu */}
                            <button
                                type="button"
                                onClick={() => setShowEmojiPicker(p => !p)}
                                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all flex-shrink-0 text-xl ${
                                    showEmojiPicker
                                        ? 'bg-emerald-100 dark:bg-emerald-900/40'
                                        : 'bg-slate-100 dark:bg-zinc-700 hover:bg-slate-200 dark:hover:bg-zinc-600'
                                }`}
                                title="Emoji ekle"
                            >
                                😊
                            </button>
                            <input
                                ref={inputRef}
                                type="text"
                                value={newMessage}
                                onChange={(e) => setNewMessage(e.target.value)}
                                placeholder="Mesajınızı yazın..."
                                maxLength={500}
                                className="flex-1 px-4 py-2.5 bg-slate-50 dark:bg-zinc-700 border border-slate-200 dark:border-zinc-600 rounded-xl text-sm text-slate-800 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all placeholder:text-slate-400 dark:placeholder:text-zinc-500"
                            />
                            <button
                                type="submit"
                                disabled={!newMessage.trim() || sending}
                                className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-600 text-white rounded-xl flex items-center justify-center hover:from-emerald-600 hover:to-teal-700 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0 shadow-sm"
                            >
                                {sending ? (
                                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                    </svg>
                                ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                                    </svg>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </>
    );
};

export default LiveChat;