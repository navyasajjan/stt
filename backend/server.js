// backend/server.js
const express = require('express');
const cors = require('cors');
const { OpenAI } = require('openai');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3001;

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static('public'));

// In-memory session store (use Redis in production)
const sessions = new Map();

// Generate ephemeral session token
app.post('/session', async (req, res) => {
  try {
    const sessionId = Math.random().toString(36).substring(2) + Date.now().toString(36);
    const expiresAt = Date.now() + (60 * 60 * 1000); // 1 hour expiration
    
    sessions.set(sessionId, {
      id: sessionId,
      expiresAt,
      createdAt: Date.now(),
    });
    
    res.json({ sessionId, expiresAt });
  } catch (error) {
    console.error('Session creation error:', error);
    res.status(500).json({ error: 'Failed to create session' });
  }
});

// Validate session middleware
const validateSession = (req, res, next) => {
  const sessionId = req.headers['x-session-id'];
  
  if (!sessionId) {
    return res.status(401).json({ error: 'Session ID required' });
  }
  
  const session = sessions.get(sessionId);
  
  if (!session) {
    return res.status(401).json({ error: 'Invalid session' });
  }
  
  if (session.expiresAt < Date.now()) {
    sessions.delete(sessionId);
    return res.status(401).json({ error: 'Session expired' });
  }
  
  req.session = session;
  next();
};

// RAG implementation (optional)
const rag = {
  documents: [],
  index: null,
  
  async initialize() {
    if (process.env.ENABLE_RAG === 'true') {
      try {
        // Load and index documents
        const docsPath = path.join(__dirname, 'rag', 'documents');
        if (fs.existsSync(docsPath)) {
          const files = fs.readdirSync(docsPath);
          for (const file of files) {
            if (file.endsWith('.txt')) {
              const content = fs.readFileSync(path.join(docsPath, file), 'utf8');
              this.documents.push({
                content,
                embedding: null,
              });
            }
          }
          
          // Create embeddings (simplified - use a proper vector DB in production)
          if (this.documents.length > 0) {
            console.log('Creating embeddings for RAG...');
            // In a real implementation, you would use OpenAI's embeddings API
            // and store them in a vector database like Pinecone or FAISS
          }
        }
      } catch (error) {
        console.error('RAG initialization error:', error);
      }
    }
  },
  
  async search(query) {
    if (!this.index || this.documents.length === 0) return [];
    
    // Simplified search - in a real implementation, you would:
    // 1. Create embedding for the query
    // 2. Search the vector database for similar documents
    // 3. Return the top results
    
    // For now, return empty array
    return [];
  }
};

// Initialize RAG
rag.initialize();

// Conversation endpoint
app.post('/conversation', validateSession, async (req, res) => {
  try {
    const { messages, audioFormat = 'mp3' } = req.body;
    
    // Add RAG context if enabled
    let context = '';
    if (process.env.ENABLE_RAG === 'true' && messages.length > 0) {
      const lastMessage = messages[messages.length - 1].content;
      const relevantDocs = await rag.search(lastMessage);
      if (relevantDocs.length > 0) {
        context = `Relevant context: ${relevantDocs.map(d => d.content).join('\n')}\n\n`;
      }
    }
    
    // Prepare messages with context
    const messagesWithContext = [
      {
        role: 'system',
        content: `${context}You are a helpful, friendly AI assistant. Respond conversationally and keep responses concise.`
      },
      ...messages
    ];
    
    // Call OpenAI API
    const completion = await openai.chat.completions.create({
      model: process.env.MODEL_NAME || 'gpt-4o',
      messages: messagesWithContext,
      max_tokens: 500,
    });
    
    const responseText = completion.choices[0].message.content;
    
    // Generate speech from response
    const mp3 = await openai.audio.speech.create({
      model: "tts-1",
      voice: "alloy",
      input: responseText,
      response_format: audioFormat,
    });
    
    const buffer = Buffer.from(await mp3.arrayBuffer());
    const audioBase64 = buffer.toString('base64');
    
    res.json({
      text: responseText,
      audio: `data:audio/${audioFormat};base64,${audioBase64}`
    });
  } catch (error) {
    console.error('Conversation error:', error);
    res.status(500).json({ error: 'Failed to process conversation' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});