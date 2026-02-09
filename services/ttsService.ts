
import { GoogleGenAI, Modality } from "@google/genai";

const API_KEY = "ak_d331ec853fb5f244263a2f517929ab00474d";
const PROXY_URL = "https://corsproxy.io/?"; 
const TARGET_URL = "https://api.allvoicelab.cn/v1";

// Initialize Gemini for native TTS fallback
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export interface AudioResponse {
    data?: string; // Base64 encoded audio
    format: 'pcm' | 'mp3' | 'wav' | 'native';
}

const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      const parts = base64String.split(',');
      const data = parts.length > 1 ? parts[1] : parts[0];
      resolve(data);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

/**
 * Browser-native TTS as the ultimate fallback (Web Speech API).
 * Used when all remote AI services fail (e.g., 429 Quota Exceeded).
 */
const playBrowserNativeSpeech = (text: string): Promise<AudioResponse> => {
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    utterance.rate = 1.0;
    utterance.pitch = 1.2; // Slightly higher pitch for a "pet" feel
    
    utterance.onend = () => {
      console.log("[TTS Service] Local Browser Speech Finished.");
    };

    window.speechSynthesis.speak(utterance);
    // Return a special 'native' format to inform the UI that playback is handled locally
    resolve({ format: 'native' });
  });
};

/**
 * Native Gemini TTS implementation.
 */
const generateGeminiNativeSpeech = async (text: string): Promise<AudioResponse | null> => {
  console.log("[TTS Service] Attempting Gemini Native TTS...");
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Say naturally: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      return {
        data: base64Audio,
        format: 'pcm'
      };
    }
    return null;
  } catch (err: any) {
    // Detect 429 error and trigger local fallback
    if (err?.message?.includes("429") || err?.message?.includes("RESOURCE_EXHAUSTED")) {
      console.warn("[TTS Service] Gemini Quota Exceeded (429). Falling back to Browser Speech.");
      return playBrowserNativeSpeech(text);
    }
    console.error("[TTS Service] Gemini Native Failed:", err);
    return null;
  }
};

/**
 * Upload voice sample to create a voice clone.
 */
export const createVoiceClone = async (name: string, audioBlob: Blob): Promise<string | null> => {
    const formData = new FormData();
    formData.append("name", name);
    formData.append("files", audioBlob, "voice_sample.webm"); 
    formData.append("description", `User voice clone for ${name}`);

    const url = `${PROXY_URL}${encodeURIComponent(`${TARGET_URL}/voices/add`)}`;

    try {
        const response = await fetch(url, {
            method: "POST",
            headers: { "ai-api-key": API_KEY },
            body: formData
        });

        if (!response.ok) {
            return "gemini_native_voice"; 
        }

        const data = await response.json();
        return data.voice_id || data.id || data?.data?.voice_id || null;
    } catch (e) {
        return "gemini_native_voice";
    }
};

/**
 * Main TTS entry point with multi-level fallback.
 */
export const generateCustomSpeech = async (
  text: string, 
  _refAudio?: string | null, 
  _refText?: string | null, 
  voiceId: string | null = null
): Promise<AudioResponse | null> => {
  
  if (!text) return null;

  // Level 1: Check if forced to use Gemini
  if (voiceId === "gemini_native_voice") {
      return generateGeminiNativeSpeech(text);
  }

  const activeVoiceId = voiceId || "1";
  const url = `${PROXY_URL}${encodeURIComponent(`${TARGET_URL}/text-to-speech/create`)}`;

  try {
      const response = await fetch(url, {
          method: "POST",
          headers: {
              "ai-api-key": API_KEY,
              "Content-Type": "application/json"
          },
          body: JSON.stringify({
              text: text,
              voice_id: activeVoiceId,
              model_id: "default-v1" 
          })
      });

      if (!response.ok) {
          // Level 2 Fallback: Gemini
          return generateGeminiNativeSpeech(text);
      }

      const contentType = response.headers.get("content-type");
      let base64data = "";
      let format: 'mp3' | 'wav' = 'mp3';

      if (contentType && contentType.includes("application/json")) {
          const json = await response.json();
          const audioUrl = json.audio_url || json.data?.audio_url;
          const audioB64 = json.audio_base64 || json.data?.audio_base64;

          if (audioUrl) {
              const audioUrlProxy = `${PROXY_URL}${encodeURIComponent(audioUrl)}`;
              const audioRes = await fetch(audioUrlProxy);
              const blob = await audioRes.blob();
              base64data = await blobToBase64(blob);
              if (blob.type.includes("wav")) format = "wav";
          } else if (audioB64) {
              base64data = audioB64;
          }
      } else {
          const blob = await response.blob();
          base64data = await blobToBase64(blob);
          if (blob.type.includes("wav")) format = "wav";
      }

      return base64data ? { data: base64data, format } : generateGeminiNativeSpeech(text);
  } catch (error: any) {
      // Level 2 Fallback: Gemini
      return generateGeminiNativeSpeech(text);
  }
};
