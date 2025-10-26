import { supabase } from '@/integrations/supabase/client';

interface ChatRequest {
  messages: Array<{
    role: 'user' | 'assistant' | 'system';
    content: string;
  }>;
  orgId?: string;
  sessionId?: string;
}

interface ChatResponse {
  answer: string;
  citations: Array<{
    title: string;
    snippet: string;
    url?: string;
  }>;
  confidence: number;
  sessionId?: string;
  requestId?: string;
  message?: string;
}

interface IngestRequest {
  documentId: string;
  orgId?: string;
  sessionId?: string;
  filePath?: string;
}

interface IngestResponse {
  success: boolean;
  message: string;
  sessionId?: string;
}

class N8nClient {
  private baseUrl: string;

  constructor(baseUrl: string = 'https://texarai.app.n8n.cloud') {
    this.baseUrl = baseUrl;
  }

  private async makeRequest<T>(
    endpoint: string,
    data: any,
    token?: string
  ): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      console.log('Making request to:', `${this.baseUrl}${endpoint}`);
      console.log('Request data:', data);
      console.log('Request headers:', headers);
      
      // Create abort controller for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 second timeout
      
      try {
        const response = await fetch(`${this.baseUrl}${endpoint}`, {
          method: 'POST',
          headers,
          body: JSON.stringify(data),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        console.log('Response status:', response.status);
        console.log('Response headers:', Object.fromEntries(response.headers.entries()));

        if (!response.ok) {
          const errorText = await response.text();
          console.error('N8n request failed:', response.status, response.statusText, errorText);
          throw new Error(`N8n request failed: ${response.status} ${response.statusText} - ${errorText}`);
        }

        const responseData = await response.json();
        console.log('Response data:', responseData);
        return responseData as T;
      } catch (fetchError: any) {
        clearTimeout(timeoutId);
        
        if (fetchError.name === 'AbortError') {
          console.error('Request timed out after 60 seconds');
          throw new Error('Request timed out. The server is taking too long to respond.');
        }
        
        console.error('Fetch error:', fetchError);
        throw fetchError;
      }
    } catch (error) {
      console.error('N8n webhook request failed:', error);
      throw error;
      
      // Fallback for development when n8n webhook isn't available
      // console.error('N8n webhook request failed, using fallback response:', error);
      
      // if (endpoint.includes('chat')) {
      //   return {
      //     message: "I'm a demo AI assistant. The actual n8n webhook integration is not configured yet. Please set up your n8n workflow endpoints to enable full functionality.",
      //     citations: [
      //       {
      //         title: "Demo Response",
      //         snippet: "This is a fallback response while the n8n integration is being configured.",
      //       }
      //     ],
      //     confidence: 85,
      //   } as T;
      // } else if (endpoint.includes('ingest')) {
      //   return {
      //     success: true,
      //     message: "Document upload simulated (n8n webhook not configured)",
      //   } as T;
      // }
      
      // throw error;
    }
  }

  async chat(request: ChatRequest, token?: string): Promise<ChatResponse> {
    // Use local RAG API instead of n8n
    try {
      const API_BASE = import.meta.env.VITE_API_URL || 'https://temosai-backend.onrender.com';
      const RAG_API_URL = `${API_BASE}/api/ask`;

      console.log('VITE_API_URL:', import.meta.env.VITE_API_URL);
      console.log('Using RAG_API_URL:', RAG_API_URL);

      // Get the last user message
      const lastUserMessage = request.messages.filter(m => m.role === 'user').pop();
      if (!lastUserMessage) {
        throw new Error('No user message found');
      }

      const response = await fetch(RAG_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question: lastUserMessage.content,
          top_k: 20,  // Aumentado de 5 a 20 para considerar más documentos
        }),
      });

      if (!response.ok) {
        throw new Error(`RAG API error: ${response.statusText}`);
      }

      const data = await response.json();

      // Transform RAG API response to ChatResponse format
      return {
        answer: data.answer,
        citations: data.sources?.map((s: any) => ({
          title: s.titulo,
          snippet: s.fragmento || `${s.tipo} - ${s.fecha}`,
          url: s.url,
        })) || [],
        confidence: 85,
      };
    } catch (err) {
      console.error('Error calling RAG API:', err);
      throw err;
    }
  }

  async ingest(request: IngestRequest, token?: string): Promise<IngestResponse> {
    return this.makeRequest<IngestResponse>('/webhook/b506ae77-aaf0-4eeb-91a1-6a680302c808', request, token);
  }
}

export const n8nClient = new N8nClient();
export type { ChatRequest, ChatResponse, IngestRequest, IngestResponse };