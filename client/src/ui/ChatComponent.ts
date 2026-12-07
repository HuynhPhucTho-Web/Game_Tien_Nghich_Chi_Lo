import { eventBus } from '../core/EventBus.js';

export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  channel: 'world' | 'guild' | 'team' | 'system';
  isHighlight?: boolean;
  timestamp: number;
  count: number;
}

export class ChatComponent {
  private messagesBox: HTMLElement;
  private chatForm: HTMLFormElement;
  private chatInput: HTMLInputElement;
  private chatBodyWrap: HTMLElement;
  private currentChannel = 'all';
  private messages: ChatMessage[] = [];
  public activeBubbleText = '';
  public activeBubbleUntil = 0;

  constructor() {
    this.messagesBox = document.getElementById('chat-messages')!;
    this.chatForm = document.getElementById('chat-form') as HTMLFormElement;
    this.chatInput = document.getElementById('chat-input') as HTMLInputElement;
    this.chatBodyWrap = document.getElementById('chat-body-wrap')!;

    this.initDefaultMessages();
    this.bindEvents();
    this.bindTabs();
    this.renderFilteredMessages();
  }

  private initDefaultMessages(): void {
    const initList: Array<{ sender: string; text: string; channel: 'world' | 'guild' | 'team' | 'system'; isHighlight?: boolean }> = [
      { sender: 'Hệ Thống', text: 'Chào mừng Đạo Hữu nhập thế Thiên Hà Tiên Cảnh!', channel: 'system', isHighlight: true },
      { sender: 'Thế Giới', text: 'TiênPhong: Có ai biết cách tăng tu vi nhanh không?', channel: 'world' },
      { sender: 'Bang Hội', text: 'VạnKiếm: Bang tuyển thành viên, cùng nhau tu tiên!', channel: 'guild' },
      { sender: 'Thế Giới', text: 'ThanhTâm: Cần tìm đồng đội phó bản 80+', channel: 'world' },
      { sender: 'Hệ Thống', text: 'Chúc mừng người chơi đạt cảnh giới Ngưng Khí Tầng 15!', channel: 'system', isHighlight: true }
    ];

    initList.forEach((m, idx) => {
      this.messages.push({
        id: `init_${idx}`,
        sender: m.sender,
        text: m.text,
        channel: m.channel,
        isHighlight: m.isHighlight,
        timestamp: Date.now() - (initList.length - idx) * 1000,
        count: 1
      });
    });
  }

  private bindTabs(): void {
    const tabs = document.querySelectorAll('.xx-chat-tab');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        this.currentChannel = (tab as HTMLElement).dataset.tab || 'all';

        if (this.currentChannel === 'world') {
          this.chatInput.placeholder = 'Kênh Thế Giới: Nhập nội dung...';
        } else if (this.currentChannel === 'guild') {
          this.chatInput.placeholder = 'Kênh Bang Hội: Nhập nội dung...';
        } else if (this.currentChannel === 'team') {
          this.chatInput.placeholder = 'Kênh Đội: Nhập nội dung...';
        } else if (this.currentChannel === 'system') {
          this.chatInput.placeholder = 'Kênh Hệ Thống (Chỉ đọc)...';
        } else {
          this.chatInput.placeholder = 'Nhập nội dung chat...';
        }

        this.renderFilteredMessages();
      });
    });
  }

  private bindEvents(): void {
    document.getElementById('btn-toggle-chat')?.addEventListener('click', () => {
      this.chatBodyWrap.classList.toggle('hidden');
    });

    const emojis = ['😊', '⚔️', '🌸', '🔥', '✨', '📜', '🙏'];
    let emIdx = 0;
    document.getElementById('btn-emoji')?.addEventListener('click', () => {
      this.chatInput.value += emojis[emIdx++ % emojis.length];
      this.chatInput.focus();
    });

    this.chatForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      let val = this.chatInput.value.trim();
      if (!val) return;

      // Tự động thêm tiền tố nếu đang ở tab Bang hội hoặc Đội
      if (this.currentChannel === 'guild' && !val.startsWith('[Bang Hội]')) {
        val = `[Bang Hội] ${val}`;
      } else if (this.currentChannel === 'team' && !val.startsWith('[Đội]')) {
        val = `[Đội] ${val}`;
      }

      eventBus.emit('chat:send', val);
      this.activeBubbleText = val;
      this.activeBubbleUntil = performance.now() + 5500;
      this.chatInput.value = '';
      this.chatInput.blur();
    });

    eventBus.on('chat:received', (packet: { sender: string; text: string; isSystem?: boolean }) => {
      this.appendMessage(packet.sender, packet.text, packet.isSystem);
    });
  }

  public appendMessage(sender: string, text: string, isHighlight = false): void {
    // 1. Phân loại kênh tự động
    let channel: 'world' | 'guild' | 'team' | 'system' = 'world';
    if (sender === 'Thiên Đạo' || sender === 'Hệ thống' || sender === 'Hệ Thống' || isHighlight) {
      channel = 'system';
    } else if (text.startsWith('[Bang Hội]') || text.startsWith('[Bang]')) {
      channel = 'guild';
    } else if (text.startsWith('[Đội]')) {
      channel = 'team';
    }

    // 2. Chống lặp tin nhắn (Deduplication trong vòng 8 giây)
    const now = Date.now();
    const lastMsg = this.messages[this.messages.length - 1];
    if (lastMsg && lastMsg.sender === sender && lastMsg.text === text && (now - lastMsg.timestamp) < 8000) {
      lastMsg.count = (lastMsg.count || 1) + 1;
      lastMsg.timestamp = now;
      this.renderFilteredMessages();
      return;
    }

    // 3. Thêm tin nhắn mới vào danh sách
    this.messages.push({
      id: `msg_${now}_${Math.random().toString(36).slice(2, 6)}`,
      sender,
      text,
      channel,
      isHighlight,
      timestamp: now,
      count: 1
    });

    // Giữ tối đa 60 tin nhắn
    if (this.messages.length > 60) {
      this.messages.shift();
    }

    this.renderFilteredMessages();
  }

  private renderFilteredMessages(): void {
    if (!this.messagesBox) return;

    // Lọc theo tab hiện tại
    const filtered = this.messages.filter(m => {
      if (this.currentChannel === 'all') return true;
      if (this.currentChannel === 'world') return m.channel === 'world';
      if (this.currentChannel === 'guild') return m.channel === 'guild';
      if (this.currentChannel === 'team') return m.channel === 'team';
      if (this.currentChannel === 'system') return m.channel === 'system';
      return true;
    });

    this.messagesBox.innerHTML = '';

    if (filtered.length === 0) {
      const emptyRow = document.createElement('div');
      emptyRow.className = 'text-slate-400 italic text-[10px] text-center py-4';
      emptyRow.textContent = 'Chưa có tin nhắn nào trong kênh này.';
      this.messagesBox.appendChild(emptyRow);
      return;
    }

    filtered.forEach(m => {
      const row = document.createElement('div');
      row.className = 'leading-snug flex items-start gap-1';

      // Màu sắc tiền tố theo kênh
      const senderSpan = document.createElement('span');
      senderSpan.className = 'font-semibold shrink-0';
      if (m.channel === 'system') {
        senderSpan.className += ' text-[#facc15]';
      } else if (m.channel === 'guild') {
        senderSpan.className += ' text-[#34d399]';
      } else if (m.channel === 'team') {
        senderSpan.className += ' text-[#67e8f9]';
      } else {
        senderSpan.className += ' text-[#f59e0b]';
      }

      // Kênh hiển thị
      const channelLabel = m.channel === 'system' ? '[Hệ Thống]' : m.channel === 'guild' ? '[Bang Hội]' : m.channel === 'team' ? '[Đội]' : '[Thế Giới]';
      senderSpan.textContent = `${channelLabel} ${m.sender}: `;

      const textSpan = document.createElement('span');
      textSpan.className = m.channel === 'system' ? 'text-[#fef08a]' : 'text-[#fffbeb] break-all';
      textSpan.textContent = m.text;

      // Huy hiệu đếm tin lặp nếu có
      if (m.count > 1) {
        const countBadge = document.createElement('span');
        countBadge.className = 'ml-1 px-1 py-0.2 rounded bg-amber-500/20 text-[#facc15] text-[9px] font-bold';
        countBadge.textContent = `x${m.count}`;
        textSpan.appendChild(countBadge);
      }

      row.appendChild(senderSpan);
      row.appendChild(textSpan);
      this.messagesBox.appendChild(row);
    });

    this.messagesBox.scrollTop = this.messagesBox.scrollHeight;
  }
}
