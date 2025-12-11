
import { GoogleGenAI, Type } from "@google/genai";
import { ScheduleEvent, ProgressStatus } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Helper to convert file to Base64
export const fileToGenerativePart = async (file: File): Promise<{ inlineData: { data: string; mimeType: string } }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = (reader.result as string).split(',')[1];
      resolve({
        inlineData: {
          data: base64String,
          mimeType: file.type,
        },
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

export const parseSchedule = async (textInput: string, imageFile?: File): Promise<Partial<ScheduleEvent>[]> => {
  const model = "gemini-2.5-flash";
  
  const systemInstruction = `
    You are a specialized assistant for a wedding photography scheduling app called '档期在手'.
    Your task is to extract schedule details from text or images of tables/documents.
    
    Extract the following fields if present:
    - Date (Start Date). 
      **IMPORTANT**: If a date range is found (e.g., "15-21", "15~20"), extract Start Date as 'date'.
    - End Date (Balance Due Date). Extract the end of the range here.
    - Client Name (Names of bride/groom)
    - Package (套系)
    - Extra (附加)
    - Female/Male Photographer details
    - Videographer A / Videographer B (拍摄人员)
    - Editor
    - Location/Hotel
    - Wedding Planner (婚庆)
    - Customer Service (客服)
    - Staff (负责人) -> **STRICT RULE**: Only extract this if the text explicitly labels a person as "Manager", "Person in Charge", "负责人", or "Staff". Do NOT infer this from photographers. If not found, leave EMPTY string.
    - Remarks (备注)

    Rules:
    1. Dates must be formatted strictly as YYYY-MM-DD. 
    2. If year is missing, assume the next occurrence of that date starting from today (2025).
    3. 'title' should be formatted as "YYYY.MM.DD ClientNames".
    4. 'alarmDate' should be calculated as 20 days before the event Date.
    5. Default 'status' to '${ProgressStatus.NOT_STARTED}'.
    6. Default 'color' to '#ef4444' (red).
    7. Return a JSON array of event objects.
  `;

  const parts: any[] = [];
  
  if (imageFile) {
    const imagePart = await fileToGenerativePart(imageFile);
    parts.push(imagePart);
  }
  
  if (textInput) {
    parts.push({ text: textInput });
  }

  if (parts.length === 0) {
    throw new Error("No input provided");
  }

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: {
        role: 'user',
        parts: parts
      },
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              date: { type: Type.STRING, description: "YYYY-MM-DD (Start)" },
              endDate: { type: Type.STRING, description: "YYYY-MM-DD (Balance Due Date)" },
              clientName: { type: Type.STRING },
              title: { type: Type.STRING },
              location: { type: Type.STRING },
              staff: { type: Type.STRING, description: "Only if explicitly labeled as Manager/Staff" },
              status: { type: Type.STRING, enum: Object.values(ProgressStatus) },
              alarmDate: { type: Type.STRING, description: "YYYY-MM-DD" },
              color: { type: Type.STRING },
              details: {
                type: Type.OBJECT,
                properties: {
                  package: { type: Type.STRING },
                  extra: { type: Type.STRING },
                  femalePhotographer: { type: Type.STRING },
                  malePhotographer: { type: Type.STRING },
                  videographerA: { type: Type.STRING },
                  videographerB: { type: Type.STRING },
                  editor: { type: Type.STRING },
                  weddingPlanner: { type: Type.STRING },
                  customerService: { type: Type.STRING },
                  remarks: { type: Type.STRING }
                }
              }
            },
            required: ["date", "clientName"]
          }
        }
      }
    });

    const result = response.text;
    if (!result) return [];
    
    const parsed = JSON.parse(result);
    // Add IDs on client side
    return parsed.map((p: any) => ({
        ...p,
        id: crypto.randomUUID(),
        status: p.status || ProgressStatus.NOT_STARTED,
        color: p.color || '#ef4444'
    }));

  } catch (error) {
    console.error("Gemini Parse Error:", error);
    throw error;
  }
};
