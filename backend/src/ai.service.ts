import { Injectable } from '@nestjs/common';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AIService {
  private genAI: GoogleGenerativeAI;
  private model: any;

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    if (apiKey) {
      this.genAI = new GoogleGenerativeAI(apiKey);
      this.model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    }
  }

  async analyzeMessage(text: string) {
    if (!this.model) return { intent: 'unknown', suggestion: '' };

    const prompt = `Analyze the following WhatsApp message from a customer and return a JSON with:
    1. "intent": (e.g., greeting, pricing, technical_support, complaint)
    2. "suggestion": (A polite and professional response in Portuguese)
    3. "priority": (low, medium, high)

    Message: "${text}"`;

    try {
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const jsonStr = response.text().replace(/```json|```/g, '').trim();
      return JSON.parse(jsonStr);
    } catch (err) {
      console.error('AI Analysis failed:', err);
      return { intent: 'error', suggestion: 'Desculpe, estou processando sua mensagem.' };
    }
  }
}
