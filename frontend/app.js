// frontend/app.js
class VoiceAssistant {
    constructor() {
        this.baseUrl = window.location.origin.includes('localhost') 
            ? 'http://localhost:3001' 
            : window.location.origin;
        
        this.sessionId = null;
        this.sessionExpiresAt = null;
        this.isRecording = false;
        this.mediaRecorder = null;
        this.audioChunks = [];
        this.conversationHistory = [];
        
        this.initializeElements();
        this.initializeEventListeners();
        this.initializeSession();
    }
    
    initializeElements() {
        this.talkButton = document.getElementById('talk-btn');
        this.stopButton = document.getElementById('stop-btn');
        this.statusElement = document.getElementById('status');
        this.sessionStatusElement = document.getElementById('session-status');
        this.transcriptElement = document.getElementById('transcript');
        this.responseElement = document.getElementById('response');
        this.historyElement = document.getElementById('history');
    }
    
    initializeEventListeners() {
        this.talkButton.addEventListener('mousedown', () => this.startRecording());
        this.talkButton.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.startRecording();
        });
        
        this.talkButton.addEventListener('mouseup', () => this.stopRecording());
        this.talkButton.addEventListener('touchend', (e) => {
            e.preventDefault();
            this.stopRecording();
        });
        
        this.talkButton.addEventListener('mouseleave', () => {
            if (this.isRecording) this.stopRecording();
        });
        
        this.stopButton.addEventListener('click', () => this.stopPlayback());
    }
    
    async initializeSession() {
        try {
            this.updateStatus('Connecting...', 'warning');
            
            const response = await fetch(`${this.baseUrl}/session`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
            });
            
            if (!response.ok) {
                throw new Error('Failed to create session');
            }
            
            const data = await response.json();
            this.sessionId = data.sessionId;
            this.sessionExpiresAt = data.expiresAt;
            
            this.updateStatus('Ready to talk', 'success');
            this.updateSessionStatus(`Session active until ${new Date(this.sessionExpiresAt).toLocaleTimeString()}`);
            
            // Set up session refresh timer
            this.setupSessionRefresh();
            
        } catch (error) {
            console.error('Session initialization error:', error);
            this.updateStatus('Connection failed', 'error');
            this.updateSessionStatus('No active session');
        }
    }
    
    setupSessionRefresh() {
        // Refresh session 5 minutes before expiration
        const refreshTime = this.sessionExpiresAt - Date.now() - (5 * 60 * 1000);
        
        if (refreshTime > 0) {
            setTimeout(() => {
                this.initializeSession();
            }, refreshTime);
        }
    }
    
    updateStatus(message, type = 'info') {
        this.statusElement.textContent = message;
        this.statusElement.className = type;
    }
    
    updateSessionStatus(message) {
        this.sessionStatusElement.textContent = message;
    }
    
    async startRecording() {
        if (this.isRecording) return;
        
        try {
            this.isRecording = true;
            this.audioChunks = [];
            this.updateStatus('Recording...', 'recording');
            
            // Clear previous transcript
            this.transcriptElement.innerHTML = '<div class="typing-indicator"><span></span><span></span><span></span></div>';
            
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
            
            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.audioChunks.push(event.data);
                }
            };
            
            this.mediaRecorder.onstop = () => {
                this.processAudio();
                stream.getTracks().forEach(track => track.stop());
            };
            
            this.mediaRecorder.start(100); // Collect data in 100ms chunks
            
        } catch (error) {
            console.error('Recording error:', error);
            this.updateStatus('Microphone access denied', 'error');
            this.isRecording = false;
        }
    }
    
    async stopRecording() {
        if (!this.isRecording || !this.mediaRecorder) return;
        
        this.isRecording = false;
        this.updateStatus('Processing...', 'processing');
        
        if (this.mediaRecorder.state !== 'inactive') {
            this.mediaRecorder.stop();
        }
    }
    
    async processAudio() {
        try {
            const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
            
            // Convert blob to base64
            const reader = new FileReader();
            reader.readAsDataURL(audioBlob);
            
            reader.onloadend = async () => {
                const base64Audio = reader.result.split(',')[1];
                
                // For a production app, you would send this to a speech-to-text service
                // For this demo, we'll simulate transcription
                this.simulateTranscription();
                
                // In a real implementation, you would:
                // 1. Send audio to Whisper API for transcription
                // 2. Add transcript to conversation history
                // 3. Send to GPT for response
                // 4. Convert response to speech
            };
            
        } catch (error) {
            console.error('Audio processing error:', error);
            this.updateStatus('Processing failed', 'error');
        }
    }
    
    simulateTranscription() {
        // Simulate transcription process
        setTimeout(() => {
            const userMessage = "This is a simulated transcription. In a real implementation, audio would be sent to OpenAI's Whisper API for speech-to-text conversion.";
            
            this.transcriptElement.textContent = userMessage;
            this.addToHistory('user', userMessage);
            
            // Simulate AI response
            this.simulateAIResponse(userMessage);
        }, 1000);
    }
    
    simulateAIResponse(userMessage) {
        this.updateStatus('AI thinking...', 'processing');
        this.responseElement.innerHTML = '<div class="typing-indicator"><span></span><span></span><span></span></div>';
        
        // Simulate API call delay
        setTimeout(async () => {
            try {
                // In a real implementation, this would call your backend API
                // For demo purposes, we'll use a simulated response
                const simulatedResponse = "This is a simulated AI response. In a real implementation, this would come from OpenAI's GPT model based on the conversation history and any relevant context from RAG.";
                
                this.responseElement.textContent = simulatedResponse;
                this.addToHistory('ai', simulatedResponse);
                
                // Simulate text-to-speech
                await this.simulateTextToSpeech(simulatedResponse);
                
                this.updateStatus('Ready to talk', 'success');
                
            } catch (error) {
                console.error('AI response error:', error);
                this.responseElement.textContent = 'Sorry, I encountered an error processing your request.';
                this.updateStatus('Response failed', 'error');
            }
        }, 2000);
    }
    
    async simulateTextToSpeech(text) {
        this.updateStatus('Speaking...', 'speaking');
        this.stopButton.disabled = false;
        
        // In a real implementation, this would play audio from the TTS API
        // For demo, we'll just simulate the timing of speech
        
        // Calculate approximate speech duration (assuming 150 words per minute)
        const wordCount = text.split(' ').length;
        const durationMs = (wordCount / 150) * 60 * 1000;
        
        await new Promise(resolve => setTimeout(resolve, durationMs));
        
        this.stopButton.disabled = true;
    }
    
    stopPlayback() {
        // In a real implementation, this would stop audio playback
        this.updateStatus('Playback stopped', 'info');
        this.stopButton.disabled = true;
    }
    
    addToHistory(role, message) {
        this.conversationHistory.push({ role, message });
        
        const messageElement = document.createElement('div');
        messageElement.className = `message ${role}-message`;
        messageElement.textContent = message;
        
        this.historyElement.appendChild(messageElement);
        this.historyElement.scrollTop = this.historyElement.scrollHeight;
    }
}

// Initialize the app when the DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
    new VoiceAssistant();
});