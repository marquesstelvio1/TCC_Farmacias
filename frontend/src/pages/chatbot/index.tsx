import { useState } from 'react';
import { chatbotApi } from '../../services/chatbotApi';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export default function ChatbotPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [providerInfo, setProviderInfo] = useState<any>(null);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage: Message = { role: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const response = await chatbotApi.chat({
        message: input,
        context: 'Sistema de farmácia - assistente virtual'
      });

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: response.response
      }]);
    } catch (error) {
      console.error('Erro:', error);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Desculpe, ocorreu um erro ao processar sua mensagem.'
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const result = await chatbotApi.extractText(file);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `Texto extraído: ${result.text}`
      }]);
    } catch (error) {
      console.error('Erro no OCR:', error);
    }
  };

  const loadProviderInfo = async () => {
    const info = await chatbotApi.getProviderInfo();
    setProviderInfo(info);
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Assistente Virtual - Farmácia</h1>

      <div className="bg-gray-50 p-4 rounded mb-4">
        <button
          onClick={loadProviderInfo}
          className="text-sm text-blue-600 hover:underline"
        >
          Verificar status dos provedores de IA
        </button>
        {providerInfo && (
          <pre className="mt-2 text-xs bg-white p-2 rounded">
            {JSON.stringify(providerInfo, null, 2)}
          </pre>
        )}
      </div>

      <div className="border rounded-lg h-96 overflow-y-auto mb-4 p-4">
        {messages.length === 0 ? (
          <p className="text-gray-500">Digite sua mensagem para começar...</p>
        ) : (
          <div className="space-y-3">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-lg ${
                  msg.role === 'user'
                    ? 'bg-blue-100 ml-auto max-w-xs'
                    : 'bg-white border border-gray-200 mr-auto max-w-xs'
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>
            ))}
            {loading && (
              <div className="bg-white border border-gray-200 p-3 rounded">
                <p className="text-gray-500">Digitando...</p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex gap-2 mb-4">
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyPress={e => e.key === 'Enter' && handleSend()}
          placeholder="Pergunte algo sobre medicamentos..."
          className="flex-1 border rounded px-3 py-2"
          disabled={loading}
        />
        <button
          onClick={handleSend}
          disabled={loading || !input.trim()}
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
        >
          Enviar
        </button>
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">Carregar imagem/documento (OCR)</label>
        <input
          type="file"
          accept=".png,.jpg,.jpeg,.pdf"
          onChange={handleFileUpload}
          className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:text-blue-600 file:hover:bg-blue-50"
        />
      </div>
    </div>
  );
}