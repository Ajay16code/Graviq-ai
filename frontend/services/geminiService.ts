
import { GoogleGenAI, Type } from '@google/genai';
import { BANTAnalysis, Call, DealMomentum, GeminiCallAnalysisResult, VibeCategory } from '../types'; // Import VibeCategory
import { GEMINI_MODEL_ID } from '../constants';

interface GeminiStructuredResponse {
  transcription: string;
  budget: string;
  authority: string;
  need: string;
  timeline: string;
  vibeSummary: string;
}

/**
 * Converts a Blob or File to a Base64 string.
 * @param file The File or Blob object to convert.
 * @returns A Promise that resolves with the Base64 string of the file.
 */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      // The result is in the format "data:audio/wav;base64,..."
      // We only need the base64 part after the comma
      const base64String = (reader.result as string).split(',')[1];
      resolve(base64String);
    };
    reader.onerror = (error) => reject(error);
  });
}

/**
 * Categorizes a raw vibe summary string into a VibeCategory enum.
 * @param vibeSummary The raw vibe summary string from Gemini.
 * @returns A VibeCategory enum value.
 */
export function categorizeVibe(vibeSummary: string): VibeCategory {
  const lowerVibe = vibeSummary.toLowerCase();
  const positiveKeywords = ['positive', 'excitement', 'optimistic', 'enthusiastic', 'strong interest', 'promising', 'upbeat'];
  const negativeKeywords = ['negative', 'skepticism', 'concern', 'hesitation', 'objection', 'cooling', 'challenges', 'doubt'];
  const neutralKeywords = ['neutral', 'stable', 'calm', 'informative', 'factual', 'balanced'];

  const hasPositive = positiveKeywords.some(keyword => lowerVibe.includes(keyword));
  const hasNegative = negativeKeywords.some(keyword => lowerVibe.includes(keyword));
  const hasNeutral = neutralKeywords.some(keyword => lowerVibe.includes(keyword));

  if (hasPositive && !hasNegative && !hasNeutral) return VibeCategory.POSITIVE;
  if (hasNegative && !hasPositive && !hasNeutral) return VibeCategory.NEGATIVE;
  if (hasPositive && hasNegative) return VibeCategory.MIXED; // Contradictory signals
  if (hasNeutral && !hasPositive && !hasNegative) return VibeCategory.NEUTRAL;
  if (hasPositive || hasNegative) return VibeCategory.MIXED; // At least one strong signal, but not exclusively positive/negative
  
  return VibeCategory.UNKNOWN; // Default if no clear category
}


/**
 * Determines the deal momentum by comparing the current call's vibe with previous calls.
 * This is a simplified client-side logic. In a real application, this would involve more sophisticated AI prompting.
 * @param currentVibeCategory The vibe category of the current call.
 * @param previousCalls An array of previous calls.
 * @returns A DealMomentum enum value.
 */
function determineDealMomentum(currentVibeCategory: VibeCategory, previousCalls: Call[]): DealMomentum {
  if (previousCalls.length === 0) {
    return DealMomentum.NEW;
  }

  // Simple heuristic based on vibe categories of the last call
  const lastCall = previousCalls[0]; // Assuming previousCalls are sorted by most recent first
  const lastVibeCategory = lastCall.vibe_category;

  if (currentVibeCategory === VibeCategory.POSITIVE && lastVibeCategory !== VibeCategory.POSITIVE) {
    return DealMomentum.INCREASING;
  } else if (currentVibeCategory === VibeCategory.NEGATIVE && lastVibeCategory !== VibeCategory.NEGATIVE) {
    return DealMomentum.COOLING;
  } else if (currentVibeCategory === lastVibeCategory) {
    return DealMomentum.STABLE;
  } else if (currentVibeCategory === VibeCategory.NEUTRAL && lastVibeCategory !== VibeCategory.NEUTRAL) {
    return DealMomentum.STABLE; // Neutralizing from a non-neutral state implies stabilization
  }

  return DealMomentum.UNKNOWN; // Fallback
}

/**
 * Common interface for content parts that can be sent to Gemini.
 */
interface GeminiContentPart {
  inlineData?: {
    mimeType: string;
    data: string;
  };
  text?: string;
}

/**
 * Analyzes content (audio, text, or a mix) using the Gemini API.
 * This function is generalized to handle different input types.
 * @param contentParts An array of content parts for the Gemini API.
 * @param previousCalls An array of the last 3 calls for deal momentum context.
 * @returns A Promise resolving to GeminiCallAnalysisResult.
 */
async function processContentWithGemini(
  contentParts: GeminiContentPart[],
  previousCalls: Call[]
): Promise<GeminiCallAnalysisResult> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  let systemInstruction = `You are an expert sales intelligence AI named BohemAI. Your task is to analyze sales call content to extract critical information, including transcription, BANT details (Budget, Authority, Need, Timeline), and the overall 'vibe' or sentiment of the conversation.`;

  let userPromptBase = `Please provide the full transcription/summary of the provided content, extract the Budget, Authority, Need, and Timeline (BANT) from the conversation. 
  Also, provide a concise summary of the overall 'vibe' or sentiment of the content, highlighting any vocal micro-shifts like skepticism or excitement.
  
  If BANT elements are not explicitly mentioned, state 'Not discussed' or 'Not clear'.
  
  Provide your response in a structured JSON format with the following keys: 'transcription', 'budget', 'authority', 'need', 'timeline', 'vibeSummary'.`;

  let userPrompt = userPromptBase;
  if (previousCalls && previousCalls.length > 0) {
    const previousContext = previousCalls.map((call, index) =>
      `--- Previous Call ${previousCalls.length - index} (ID: ${call.id}) ---\n` +
      `Transcription Snippet: "${call.transcription.substring(0, Math.min(call.transcription.length, 200))}..."\n` +
      `BANT: Budget: ${call.bant_budget}, Authority: ${call.bant_authority}, Need: ${call.bant_need}, Timeline: ${call.bant_timeline}\n` +
      `Vibe: ${call.vibe_summary} (Category: ${call.vibe_category})\n`
    ).join('\n');

    userPrompt = `Given the historical context of previous calls below, and the new content:
${previousContext}
--- Current Content ---
${userPromptBase}
Also, based on the current content's vibe and BANT compared to the previous calls, give a brief assessment if the deal momentum is 'Increasing', 'Cooling', 'Stable', or 'New Deal' in the vibeSummary section, e.g., "The content had a generally positive vibe... Deal momentum: Increasing."
`;
  }

  try {
    const parts = [...contentParts]; // Create a mutable copy of contentParts
    parts.push({ text: userPrompt }); // Add the user prompt as a text part

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_ID,
      contents: { parts },
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transcription: { type: Type.STRING, description: 'The full transcription of the audio/text.' },
            budget: { type: Type.STRING, description: 'The budget discussed in the call.' },
            authority: { type: Type.STRING, description: 'The authority figure or decision-maker discussed.' },
            need: { type: Type.STRING, description: 'The customer\'s need or problem to be solved.' },
            timeline: { type: Type.STRING, description: 'The timeline for decision-making or implementation.' },
            vibeSummary: { type: Type.STRING, description: 'A summary of the overall sentiment and vocal micro-shifts (skepticism, excitement) or overall tone for text.' },
          },
          required: ['transcription', 'budget', 'authority', 'need', 'timeline', 'vibeSummary'],
        },
      },
    });

    const jsonStr = response.text?.trim(); // Use optional chaining for text
    if (!jsonStr) {
      throw new Error("Gemini returned an empty response.");
    }
    const parsedResponse: GeminiStructuredResponse = JSON.parse(jsonStr);

    const bant: BANTAnalysis = {
      budget: parsedResponse.budget,
      authority: parsedResponse.authority,
      need: parsedResponse.need,
      timeline: parsedResponse.timeline,
    };

    const vibeCategory = categorizeVibe(parsedResponse.vibeSummary); // Categorize the vibe
    const dealMomentum = determineDealMomentum(vibeCategory, previousCalls); // Use vibeCategory for momentum

    return {
      transcription: parsedResponse.transcription,
      bant,
      vibeSummary: parsedResponse.vibeSummary,
      dealMomentum,
      vibeCategory, // Include vibeCategory
      rawResponse: response,
    };
  } catch (error: any) {
    console.error('Error calling Gemini API:', error);
    if (error.message.includes("API key not found")) {
      alert("Gemini API Key is not set. Please ensure process.env.API_KEY is configured.");
    }
    throw new Error(`Failed to analyze content with Gemini: ${error.message}`);
  }
}

/**
 * Analyzes an audio file using the Gemini API.
 * Extracts transcription, BANT (Budget, Authority, Need, Timeline), and a 'vibe' summary.
 * Incorporates context from previous calls for deal momentum analysis.
 * @param base64Audio The base64 encoded audio string.
 * @param mimeType The MIME type of the audio file (e.g., 'audio/wav', 'audio/mpeg').
 * @param previousCalls An array of the last 3 calls for the client to provide context for deal arc analysis.
 * @returns A Promise resolving to GeminiCallAnalysisResult.
 */
export async function analyzeAudioContent(
  base64Audio: string,
  mimeType: string,
  previousCalls: Call[]
): Promise<GeminiCallAnalysisResult> {
  const contentParts: GeminiContentPart[] = [
    { inlineData: { mimeType, data: base64Audio } },
  ];
  return processContentWithGemini(contentParts, previousCalls);
}

/**
 * Analyzes plain text content using the Gemini API.
 * Extracts transcription (the text itself), BANT, and a 'vibe' summary.
 * Incorporates context from previous calls for deal momentum analysis.
 * @param plainText The plain text content.
 * @param previousCalls An array of the last 3 calls for deal momentum context.
 * @returns A Promise resolving to GeminiCallAnalysisResult.
 */
export async function analyzeTextContent(
  plainText: string,
  previousCalls: Call[]
): Promise<GeminiCallAnalysisResult> {
  const contentParts: GeminiContentPart[] = [
    { text: plainText },
  ];
  return processContentWithGemini(contentParts, previousCalls);
}

/**
 * Processes JSON content. It attempts to extract pre-analyzed data (transcription, BANT, vibeSummary)
 * if the JSON structure matches `GeminiCallAnalysisResult`. If not, it looks for a raw text field
 * (`transcript`, `text`, `content`) and sends it to Gemini for analysis.
 * @param jsonText The JSON content as a string.
 * @param previousCalls An array of the last 3 calls for deal momentum context.
 * @returns A Promise resolving to GeminiCallAnalysisResult.
 */
export async function analyzeJsonContent(
  jsonText: string,
  previousCalls: Call[]
): Promise<GeminiCallAnalysisResult> {
  try {
    const parsedJson = JSON.parse(jsonText);

    // Scenario 1: JSON already contains full analysis (transcription, BANT, vibeSummary, dealMomentum)
    // This assumes the JSON structure matches the expected output or similar fully analyzed format.
    if (parsedJson.transcription && parsedJson.bant && parsedJson.vibeSummary) {
      const bant: BANTAnalysis = {
        budget: parsedJson.bant.budget || 'Not discussed',
        authority: parsedJson.bant.authority || 'Not discussed',
        need: parsedJson.bant.need || 'Not clear',
        timeline: parsedJson.bant.timeline || 'Not discussed',
      };
      
      const vibeCategory = parsedJson.vibeCategory || categorizeVibe(parsedJson.vibeSummary);
      // If dealMomentum is missing from JSON, determine it based on vibe and previous calls
      const dealMomentum = parsedJson.dealMomentum || determineDealMomentum(vibeCategory, previousCalls);

      return {
        transcription: parsedJson.transcription,
        bant,
        vibeSummary: parsedJson.vibeSummary,
        dealMomentum,
        vibeCategory, // Include vibeCategory
        rawResponse: parsedJson, // Store the original parsed JSON as raw response
      };
    }

    // Scenario 2: JSON contains a field with raw text that needs to be analyzed by Gemini
    // Look for common fields like 'transcript', 'text', 'content'
    const rawTextToAnalyze = parsedJson.transcript || parsedJson.text || parsedJson.content || '';

    if (rawTextToAnalyze && typeof rawTextToAnalyze === 'string') {
      return analyzeTextContent(rawTextToAnalyze, previousCalls);
    }

    // Fallback if JSON is not in expected format or lacks analysable text
    throw new Error('JSON file does not contain a recognizable transcription or text content for analysis.');

  } catch (error: any) {
    console.error('Error parsing or analyzing JSON:', error);
    throw new Error(`Failed to process JSON content: ${error.message}`);
  }
}