import { GoogleGenAI } from "@google/genai";
import { ChatMessage } from "../types";

// Initialize the client.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const FALLBACK_IMAGES: Record<string, string> = {
    default: "https://images.unsplash.com/photo-1518791841217-8f162f1e1131?q=80&w=500&auto=format&fit=crop",
    cat: "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?q=80&w=500&auto=format&fit=crop",
    dog: "https://images.unsplash.com/photo-1543466835-00a7907e9de1?q=80&w=500&auto=format&fit=crop",
    rabbit: "https://images.unsplash.com/photo-1585110396067-27f29883652c?q=80&w=500&auto=format&fit=crop",
};

export const generatePetImage = async (description: string, referenceBase64?: string | null): Promise<string> => {
  try {
    const parts: any[] = [];
    const stylePrompt = "Adopt the style of Pop Mart Molly figurines. Convert the pet in the photo into a 3D sticker avatar with this specific style. Mimic the shape, face structure, skin tone, features, and expression. Maintain the pet's facial features and posture. White background, full body only. Ensure the final image looks like a professional Pop Mart Molly sticker.";

    if (referenceBase64) {
        const match = referenceBase64.match(/^data:(image\/[a-zA-Z]+);base64,(.+)$/);
        const mimeType = match ? match[1] : 'image/png';
        const data = match ? match[2] : referenceBase64;
        parts.push({ inlineData: { mimeType, data } });
        parts.push({ text: stylePrompt });
    } else {
        parts.push({ text: `Generate a 3D sticker avatar of a ${description}. ${stylePrompt}` });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: { parts },
      config: { imageConfig: { aspectRatio: "1:1" } }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) return `data:image/png;base64,${part.inlineData.data}`;
    }
    throw new Error("No image generated");
  } catch (error: any) {
    console.error("Gemini Image Gen Error:", error);
    return FALLBACK_IMAGES.default;
  }
};

/**
 * Detect if a cat or other animals are in the webcam frame.
 */
export const detectPetInFrame = async (base64Frame: string): Promise<{ humanDetected: boolean; petDetected: boolean; petType: string; message: string }> => {
  try {
    const cleanBase64 = base64Frame.replace(/^data:image\/(png|jpeg|jpg);base64,/, '');
    
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [
          {
            parts: [
              { inlineData: { mimeType: 'image/jpeg', data: cleanBase64 } },
              {
                text: `You are an AI vision sensor for a virtual pet companion.
                Analyze the image and determine:
                1. Is a REAL cat present? (petDetected should be true if it is specifically a cat)
                2. Are other animals or humans present?
                
                Respond ONLY with a valid JSON:
                { 
                  "humanDetected": boolean, 
                  "petDetected": boolean, 
                  "petType": "string (e.g., cat, dog, bird, none)", 
                  "reason": "short description" 
                }`
              }
            ]
          }
      ],
      config: {
          responseMimeType: "application/json"
      }
    });

    let text = response.text;
    if (!text) return { humanDetected: false, petDetected: false, petType: 'none', message: "No response" };

    try {
        const json = JSON.parse(text);
        return { 
            humanDetected: !!json.humanDetected,
            petDetected: !!json.petDetected,
            petType: json.petType || 'none',
            message: json.reason || "Processed" 
        };
    } catch (e) {
        return { humanDetected: false, petDetected: false, petType: 'none', message: "Parse error" };
    }
  } catch (error: any) {
    console.error("Detection API Error:", error);
    return { humanDetected: false, petDetected: false, petType: 'none', message: "Detection failed" };
  }
};

export const chatWithPet = async (history: ChatMessage[], newMessage: string, petType: string, petName: string): Promise<string> => {
  try {
    const prompt = `You are a realistic ${petType} named ${petName}. Respond in a short, realistic animal behavior description. Keep it under 30 words. User said: "${newMessage}"`;
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt
    });
    return response.text || "...";
  } catch (error: any) {
    return "Meow? (Connection error)";
  }
};