document.addEventListener('DOMContentLoaded', () => {
    const chatForm = document.getElementById('chat-form');
    const userInput = document.getElementById('user-input');
    const messagesContainer = document.getElementById('messages-container');
    const chatArea = document.getElementById('chat-area');
    
    // Mobile Sidebar Toggle
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const sidebar = document.getElementById('sidebar');

    if (mobileMenuBtn && sidebar) {
        mobileMenuBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            sidebar.classList.toggle('show');
        });

        // Close sidebar when clicking outside on mobile
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 768 && sidebar.classList.contains('show')) {
                if (!sidebar.contains(e.target) && e.target !== mobileMenuBtn) {
                    sidebar.classList.remove('show');
                }
            }
        });
    }

    // Function to set input value from quick suggestions
    window.setInputValue = (text) => {
        userInput.value = text;
        userInput.focus();
    };

    // Form submit handler
    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const messageText = userInput.value.trim();
        if (!messageText) return;

        // Clear input
        userInput.value = '';

        // Add user message
        appendMessage('user', messageText);

        // Add typing indicator
        const typingIndicatorId = showTypingIndicator();

        try {
            // Call backend API
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ message: messageText })
            });

            const data = await response.json();

            // Remove typing indicator
            removeTypingIndicator(typingIndicatorId);

            if (response.ok) {
                appendMessage('ai', data.response, data.symptoms, data.urgency);
                
                // Demo feature: conditionally show appointment button if keywords detected
                const lowercaseResponse = data.response.toLowerCase();
                if (lowercaseResponse.includes('doctor') || lowercaseResponse.includes('consult') || lowercaseResponse.includes('appointment')) {
                    appendAppointmentCard();
                }
            } else {
                appendMessage('ai', data.error || data.response || 'Sorry, something went wrong.');
            }
        } catch (error) {
            console.error('Error:', error);
            removeTypingIndicator(typingIndicatorId);
            appendMessage('ai', 'Network error. Please try again later.');
        }
    });

    function appendMessage(sender, text, symptoms = [], urgency = 'Normal') {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;

        const isAI = sender === 'ai';
        const iconClass = isAI ? 'ti-robot' : 'ti-user';
        
        // Simple markdown parsing (headings, bold, lists, breaks)
        let formattedText = text
            .replace(/^### (.*$)/gim, '<h3>$1</h3>')
            .replace(/^## (.*$)/gim, '<h3>$1</h3>')
            .replace(/^# (.*$)/gim, '<h3>$1</h3>')
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\n/g, '<br>')
            .replace(/- (.*?)<br>/g, '<li>$1</li>');
            
        // Wrap lis in ul if needed
        if (formattedText.includes('<li>')) {
            formattedText = formattedText.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');
        }

        let nlpTags = '';
        if (isAI && symptoms && symptoms.length > 0) {
            const tagsHtml = symptoms.map(s => `<span class="nlp-tag">${s}</span>`).join('');
            const urgencyHtml = urgency === 'Urgent/High Distress' ? `<span class="nlp-tag urgent-tag">Urgent</span>` : '';
            nlpTags = `<div class="nlp-tags-container" style="margin-bottom: 12px; font-size: 0.8rem; color: #64748B; display: flex; flex-wrap: wrap; gap: 6px; align-items: center;">
                        <i class="ti ti-brain" style="font-size: 1rem;"></i> <strong>NLP Extracted:</strong> 
                        ${urgencyHtml} 
                        ${tagsHtml}
                       </div>`;
        }

        messageDiv.innerHTML = `
            <div class="avatar ${sender}-avatar">
                <i class="ti ${iconClass}"></i>
            </div>
            <div class="message-content ${isAI ? 'glass-card' : ''} parsed-content">
                ${nlpTags}
                ${formattedText}
            </div>
        `;

        messagesContainer.appendChild(messageDiv);
        scrollToBottom();
    }

    function appendAppointmentCard() {
        const cardDiv = document.createElement('div');
        cardDiv.className = `message ai-message`;
        cardDiv.innerHTML = `
            <div class="avatar ai-avatar">
                <i class="ti ti-calendar-event"></i>
            </div>
            <div class="message-content glass-card">
                <div class="response-card-title">
                    <i class="ti ti-stethoscope"></i> Recommended Action
                </div>
                <p>Based on our conversation, it may be best to consult with a medical professional.</p>
                <button class="book-appointment-btn" onclick="alert('Booking feature coming soon!')">
                    <i class="ti ti-calendar-plus"></i> Book Appointment
                </button>
            </div>
        `;
        messagesContainer.appendChild(cardDiv);
        scrollToBottom();
    }

    function showTypingIndicator() {
        const id = 'typing-' + Date.now();
        const indicatorDiv = document.createElement('div');
        indicatorDiv.className = 'message ai-message';
        indicatorDiv.id = id;
        
        indicatorDiv.innerHTML = `
            <div class="avatar ai-avatar">
                <i class="ti ti-robot"></i>
            </div>
            <div class="message-content glass-card typing-indicator">
                <div class="dot"></div>
                <div class="dot"></div>
                <div class="dot"></div>
            </div>
        `;

        messagesContainer.appendChild(indicatorDiv);
        scrollToBottom();
        return id;
    }

    function removeTypingIndicator(id) {
        const indicator = document.getElementById(id);
        if (indicator) {
            indicator.remove();
        }
    }

    function scrollToBottom() {
        chatArea.scrollTop = chatArea.scrollHeight;
    }

    // Download Report Logic
    const downloadBtn = document.getElementById('download-report-btn');
    if (downloadBtn) {
        downloadBtn.addEventListener('click', (e) => {
            e.preventDefault();
            
            // Gather all chat messages
            const messages = document.querySelectorAll('.message-content');
            if (messages.length <= 1) {
                alert("No medical discussion found to generate a report.");
                return;
            }

            let reportContent = "========================================\n";
            reportContent += "      MEDINOVA AI - MEDICAL REPORT      \n";
            reportContent += "========================================\n\n";
            
            // Extract text from chat history
            let aiCount = 0;
            messages.forEach((msgElement) => {
                const text = msgElement.innerText.trim();
                if (msgElement.parentElement.classList.contains('user-message')) {
                    reportContent += `PATIENT SYMPTOMS:\n${text}\n\n`;
                } else if (msgElement.parentElement.classList.contains('ai-message')) {
                    // Ignore the initial greeting and typing indicators
                    if (text.includes('typing') || text.includes('Hello! I am Medinova')) return;
                    
                    aiCount++;
                    reportContent += `AI ANALYSIS & RECOMMENDED MEDICINES:\n${text}\n\n`;
                }
            });

            if (aiCount === 0) {
                alert("Please chat with the AI first to generate a diagnosis and medicine report.");
                return;
            }

            reportContent += "========================================\n";
            reportContent += "DISCLAIMER: This report is generated by an AI.\n";
            reportContent += "Always consult a real doctor before taking any medicines.\n";

            // Create and download the text file
            const blob = new Blob([reportContent], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'Medinova_Medical_Report.txt';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        });
    }
});
