
import { GoogleGenAI, Type } from "@google/genai";
import { UserProfile, WorkoutPlan, FoodEntry, MetricEntry, Exercise } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const identifyFoodFromImage = async (base64Image: string) => {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: 'image/jpeg',
            data: base64Image,
          },
        },
        {
          text: "Identify the food in this image and provide its nutritional data (calories, protein, carbs, fat per typical serving). Respond only in JSON format.",
        },
      ],
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          calories: { type: Type.NUMBER },
          protein: { type: Type.NUMBER },
          carbs: { type: Type.NUMBER },
          fat: { type: Type.NUMBER },
        },
        required: ["name", "calories", "protein", "carbs", "fat"],
      },
    },
  });

  return JSON.parse(response.text || '{}');
};

export const estimateNutritionFromName = async (foodName: string) => {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Estimate the nutritional data for "${foodName}" (typical single serving). Provide calories, protein (g), carbs (g), and fat (g). Respond only in JSON.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          calories: { type: Type.NUMBER },
          protein: { type: Type.NUMBER },
          carbs: { type: Type.NUMBER },
          fat: { type: Type.NUMBER },
        },
        required: ["calories", "protein", "carbs", "fat"],
      },
    },
  });

  return JSON.parse(response.text || '{}');
};

export const getCoachAdvice = async (prompt: string, context: string) => {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `You are A&S Fitness Coach, a world-class personal trainer and nutritionist. 
    User Context: ${context}
    User Question: ${prompt}
    Provide actionable, supportive, and science-based advice. Keep it concise.`,
  });

  return response.text;
};

export const getHistoryFeedback = async (timeframe: 'daily' | 'weekly' | 'monthly', data: any) => {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `You are an expert fitness and nutrition coach. Analyze the following fitness and nutrition data for a ${timeframe} period.
    
    Data Summary: ${JSON.stringify(data)}
    
    Instructions:
    1. Focus specifically on nutrition trends: are they hitting their calorie/protein goals? Is their macro balance consistent?
    2. Mention any patterns (e.g., "You tend to undereat protein on weekends" or "Your evening snack calories are trending high").
    3. Cross-reference with activity/sleep data if available (e.g., "Higher steps on Tuesday correlated with better hunger management").
    4. Provide exactly 2-3 sentences of actionable, highly specific insights. 
    5. Maintain a professional, encouraging, and science-led tone.`,
  });
  return response.text;
};

export const getExerciseSuggestions = async (category: string, existingExercises: string[], goal: string, environment: 'anywhere' | 'gym'): Promise<Exercise[]> => {
  const envDesc = environment === 'anywhere' 
    ? "No equipment or minimal equipment only (bodyweight, bands, household items). Exercises MUST be 'Anywhere/Anytime'." 
    : "Commercial gym equipment (barbells, dumbbells, machines, cables). Exercises MUST be 'GYM ONLY'.";

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Suggest 3 complementary exercises for a "${category}" workout for a user whose goal is "${goal}" in a ${environment} environment. 
    ${envDesc}
    Current exercises in the routine: ${existingExercises.join(', ')}.
    
    CRITICAL Guidelines for tailoring based on goal:
    - muscle_gain: Focus on hypertrophy. SETS: 3-4, REPS: 8-12, REST: 60-90 seconds. Focus on controlled eccentrics.
    - weight_loss: Focus on metabolic demand. SETS: 3, REPS: 12-15 or higher, REST: 30-45 seconds. Keep intensity high.
    - endurance: Focus on muscle stamina. SETS: 2-3, REPS: 15-20+, REST: <30 seconds.
    - maintenance: Balanced approach. SETS: 3, REPS: 10-12, REST: 60 seconds.

    You must strictly follow these sets/reps/rest parameters for the goal: "${goal}".
    
    ALSO provide:
    1. 'description': A catchy one-sentence instruction for the move.
    2. 'rationale': A one-sentence explanation of how this exercise specifically helps reach the "${goal}" goal.
    3. 'imageUrl': Provide a high-quality, relevant image URL (e.g., from a CDN like Unsplash or a reliable fitness image source) that visually represents the exercise.
    
    Return as a JSON array of Exercise objects.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            sets: { type: Type.NUMBER },
            reps: { type: Type.STRING },
            rest: { type: Type.NUMBER },
            category: { type: Type.STRING, enum: ['push', 'pull', 'legs', 'core', 'back', 'shoulders', 'arms', 'other'] },
            description: { type: Type.STRING },
            rationale: { type: Type.STRING },
            imageUrl: { type: Type.STRING }
          },
          required: ["name", "sets", "reps", "rest", "category", "description", "rationale", "imageUrl"]
        }
      }
    }
  });

  return JSON.parse(response.text || '[]');
};

export const searchFoodDatabase = async (query: string) => {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Search for nutritional information for: "${query}". Include groceries, fast food, and home-cooked meals. Return a list of 5 possible matches with their macros.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            calories: { type: Type.NUMBER },
            protein: { type: Type.NUMBER },
            carbs: { type: Type.NUMBER },
            fat: { type: Type.NUMBER },
          },
          required: ["name", "calories", "protein", "carbs", "fat"],
        },
      },
    },
  });

  return JSON.parse(response.text || '[]');
};

export const generateWorkoutPlan = async (profile: UserProfile): Promise<WorkoutPlan[]> => {
  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const trainingDaysList = (profile.trainingDays || []).map(i => dayNames[i]).join(', ');
  const envDesc = profile.workoutEnvironment === 'anywhere' 
    ? "ANYWHERE/ANYTIME: Bodyweight and minimal equipment only. No machines, no heavy barbells." 
    : "GYM ONLY: Use machines, barbells, dumbbells, and typical commercial gym gear.";

  const prompt = `Generate a personalized 7-day weekly workout program (Sunday to Saturday) for a user with the following profile:
    Goal: ${profile.goal}
    Environment: ${profile.workoutEnvironment} (${envDesc})
    Active Training Days: ${trainingDaysList}
    Target Areas: ${profile.targetBodyParts.join(', ') || 'Full Body'}
    Body Metrics: Weight ${profile.weight}kg, Body Fat ${profile.bodyFatPercentage}%
    
    Guidelines:
    1. Provide exactly 7 entries, index 0 to 6.
    2. Follow the specified active training days exactly.
    3. If a day index is in [${profile.trainingDays.join(',')}], it MUST be a workout day (isRestDay: false).
    4. If a day index is NOT in [${profile.trainingDays.join(',')}], it MUST be a rest day (isRestDay: true).
    5. Categorize exercises for training days into 'push', 'pull', 'back', 'shoulders', 'arms', 'legs', 'core', or 'other'.
    6. For 'anywhere' environment, include exercises like 'Diamond Pushups', 'Walking Lunges', 'Plank', 'Pull-ups' (if bar available).
    7. For 'gym' environment, include 'Barbell Bench Press', 'Squat Rack', 'Lat Pulldowns', etc.
    8. Estimate 'caloriesBurned' for each workout based on a 45-60 minute duration and user weight.
    9. Return as a JSON array of WorkoutPlan objects.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            type: { type: Type.STRING },
            isRestDay: { type: Type.BOOLEAN },
            caloriesBurned: { type: Type.NUMBER },
            exercises: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  sets: { type: Type.NUMBER },
                  reps: { type: Type.STRING },
                  rest: { type: Type.NUMBER },
                  category: { type: Type.STRING, enum: ['push', 'pull', 'legs', 'core', 'back', 'shoulders', 'arms', 'other'] }
                },
                required: ["name", "sets", "reps", "rest", "category"]
              }
            }
          },
          required: ["title", "type", "isRestDay", "exercises", "caloriesBurned"]
        }
      }
    }
  });

  const parsed = JSON.parse(response.text || '[]');
  return parsed.map((day: any, index: number) => ({
    ...day,
    id: Math.random().toString(36).substr(2, 9),
    dayIndex: index,
    date: new Date().toISOString(),
    completed: false,
    environment: profile.workoutEnvironment
  }));
};
