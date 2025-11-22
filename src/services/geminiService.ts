
import { GoogleGenAI, Type } from "@google/genai";
import { UserProfile, DietPreferences, BioData } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
const MODEL_FLASH = 'gemini-2.5-flash';

// Helper to strip Markdown code blocks
const cleanJson = (text: string) => {
  return text.replace(/```json/g, '').replace(/```/g, '').trim();
};

// --- FALLBACK PLANS (SAFETY NET) ---
const FALLBACK_GYM = {
  splitName: "Treino ABC Clássico (Fallback)",
  days: [
    {
      id: "A",
      focus: "Peito, Ombros e Tríceps",
      caloriesEstimate: 450,
      exercises: [
        { name: "Supino Reto (Halteres ou Barra)", sets: 4, reps: "8-12", tip: "Mantenha as escápulas retraídas e controle a descida." },
        { name: "Desenvolvimento Militar", sets: 3, reps: "10-12", tip: "Não arqueie demais as costas; core contraído." },
        { name: "Elevação Lateral", sets: 3, reps: "12-15", tip: "Foco no ombro lateral, não use trapézio." },
        { name: "Tríceps Corda", sets: 4, reps: "12-15", tip: "Estenda o braço totalmente no final do movimento." },
        { name: "Supino Inclinado", sets: 3, reps: "10-12", tip: "Foco na parte superior do peitoral." }
      ]
    },
    {
      id: "B",
      focus: "Costas e Bíceps",
      caloriesEstimate: 480,
      exercises: [
        { name: "Puxada Alta (Pulley)", sets: 4, reps: "10-12", tip: "Traga a barra em direção ao peito superior." },
        { name: "Remada Curvada", sets: 3, reps: "8-10", tip: "Mantenha a coluna neutra e puxe com as costas." },
        { name: "Rosca Direta", sets: 4, reps: "10-12", tip: "Cotovelos fixos ao lado do corpo." },
        { name: "Rosca Martelo", sets: 3, reps: "12", tip: "Foco no braquial e antebraço." },
        { name: "Face Pull", sets: 3, reps: "15", tip: "Ótimo para saúde dos ombros e postura." }
      ]
    },
    {
      id: "C",
      focus: "Pernas Completo",
      caloriesEstimate: 550,
      exercises: [
        { name: "Agachamento Livre (ou Hack)", sets: 4, reps: "8-10", tip: "Desça até quebrar a paralela (90 graus)." },
        { name: "Leg Press 45", sets: 3, reps: "12", tip: "Não trave os joelhos na extensão total." },
        { name: "Cadeira Extensora", sets: 3, reps: "15", tip: "Segure 1 segundo no topo da contração." },
        { name: "Mesa Flexora", sets: 4, reps: "12", tip: "Controle a volta do movimento." },
        { name: "Panturrilha em Pé", sets: 4, reps: "15-20", tip: "Amplitude máxima, calcanhar lá embaixo." }
      ]
    }
  ]
};

const FALLBACK_HOME = {
  splitName: "Treino em Casa (Peso do Corpo)",
  days: [
    {
      id: "A",
      focus: "Empurrar (Push) + Cardio",
      caloriesEstimate: 350,
      exercises: [
        { name: "Flexão de Braço (Push-ups)", sets: 4, reps: "10-15", tip: "Se estiver difícil, apoie os joelhos no chão." },
        { name: "Flexão Diamante", sets: 3, reps: "8-12", tip: "Mãos juntas formando um losango, foco no tríceps." },
        { name: "Elevação Lateral com Garrafas", sets: 3, reps: "15", tip: "Use garrafas de água como peso." },
        { name: "Burpees", sets: 3, reps: "10", tip: "Movimento explosivo e contínuo." },
        { name: "Prancha Abdominal", sets: 3, reps: "45s", tip: "Corpo reto, contraia glúteos e abdômen." }
      ]
    },
    {
      id: "B",
      focus: "Puxar (Pull) + Core",
      caloriesEstimate: 320,
      exercises: [
        { name: "Remada Unilateral (com Mochila/Peso)", sets: 4, reps: "12", tip: "Apoie em uma cadeira e puxe o peso." },
        { name: "Rosca Direta (com Mochila/Peso)", sets: 3, reps: "12-15", tip: "Use qualquer objeto pesado seguro." },
        { name: "Supermans", sets: 3, reps: "15", tip: "Deitado de barriga, levante braços e pernas." },
        { name: "Abdominal Remador", sets: 3, reps: "20", tip: "Abrace os joelhos no topo do movimento." },
        { name: "Perdigueiro", sets: 3, reps: "12/lado", tip: "Braço direito e perna esquerda simultâneos." }
      ]
    },
    {
      id: "C",
      focus: "Pernas (Legs) + HIIT",
      caloriesEstimate: 400,
      exercises: [
        { name: "Agachamento Livre (Air Squat)", sets: 4, reps: "20", tip: "Peso nos calcanhares, peito aberto." },
        { name: "Afundo (Lunges)", sets: 3, reps: "12/perna", tip: "Joelho de trás quase toca o chão." },
        { name: "Agachamento Búlgaro (Pé no sofá)", sets: 3, reps: "10/perna", tip: "Foco total no glúteo e quadríceps." },
        { name: "Elevação Pélvica (Ponte)", sets: 4, reps: "20", tip: "Contraia forte o glúteo no topo." },
        { name: "Polichinelos", sets: 3, reps: "50", tip: "Acelere para elevar a frequência cardíaca." }
      ]
    }
  ]
};

export const analyzeBodyComposition = async (images: string[], user: UserProfile): Promise<BioData> => {
  try {
    const imageParts = images.map(base64 => ({
      inlineData: { mimeType: 'image/jpeg', data: base64 },
    }));

    const prompt = `
      Atue como um scanner de Bioimpedância Médica de alta precisão.
      Dados do paciente: ${user.age} anos, ${user.gender}, Altura ${user.height}cm, Peso ${user.weight}kg.
      
      Analise as fotos fornecidas visualmente para estimar a composição corporal completa.
      Você DEVE gerar um relatório JSON detalhado simulando uma máquina InBody.
      
      Regras de Estimativa:
      1. 'score': De 0 a 100. (80+ excelente, 70-80 bom, <70 precisa melhorar).
      2. 'evaluation': Deve ser 'low' (baixo), 'normal' (padrão) ou 'high' (alto/excesso).
      3. Estime com base em médias populacionais e pistas visuais (definição muscular, volume abdominal).
      4. Calcule BMI e BMR matematicamente.
    `;

    const response = await ai.models.generateContent({
      model: MODEL_FLASH,
      contents: {
        parts: [
          ...imageParts,
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.NUMBER, description: "Pontuação geral 0-100" },
            bodyType: { type: Type.STRING, description: "Ex: Musculoso, Padrão, Obeso, Magro, Atleta" },
            
            weight: {
               type: Type.OBJECT,
               properties: {
                  value: { type: Type.NUMBER },
                  unit: { type: Type.STRING, description: "kg" },
                  evaluation: { type: Type.STRING, enum: ['low', 'normal', 'high'] },
                  ideal_min: { type: Type.NUMBER },
                  ideal_max: { type: Type.NUMBER }
               }
            },
            bmi: {
               type: Type.OBJECT,
               properties: {
                  value: { type: Type.NUMBER },
                  unit: { type: Type.STRING, description: "kg/m2" },
                  evaluation: { type: Type.STRING, enum: ['low', 'normal', 'high'] },
                  ideal_min: { type: Type.NUMBER },
                  ideal_max: { type: Type.NUMBER }
               }
            },
            bodyFat: {
               type: Type.OBJECT,
               properties: {
                  value: { type: Type.NUMBER },
                  unit: { type: Type.STRING, description: "%" },
                  evaluation: { type: Type.STRING, enum: ['low', 'normal', 'high'] },
                  ideal_min: { type: Type.NUMBER },
                  ideal_max: { type: Type.NUMBER }
               }
            },
            muscleMass: {
               type: Type.OBJECT,
               properties: {
                  value: { type: Type.NUMBER },
                  unit: { type: Type.STRING, description: "kg" },
                  evaluation: { type: Type.STRING, enum: ['low', 'normal', 'high'] },
                  ideal_min: { type: Type.NUMBER },
                  ideal_max: { type: Type.NUMBER }
               }
            },
            
            visceralFat: { type: Type.NUMBER, description: "Nível 1-20" },
            boneMass: { type: Type.NUMBER, description: "kg" },
            bodyWater: { type: Type.NUMBER, description: "%" },
            protein: { type: Type.NUMBER, description: "%" },
            bmr: { type: Type.NUMBER, description: "kcal" },
            metabolicAge: { type: Type.NUMBER, description: "anos" },
            subcutaneousFat: { type: Type.NUMBER, description: "%" },
            
            analysis: { type: Type.STRING, description: "Análise textual detalhada do físico." },
            recommendation: { type: Type.STRING, description: "Recomendação prática para melhorar o score." }
          }
        }
      }
    });
    
    return JSON.parse(cleanJson(response.text || '{}'));
  } catch (error) {
    console.error("Body analysis error", error);
    throw error;
  }
};

export const analyzeFood = async (base64Image: string) => {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_FLASH,
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
          { text: `Identifique o alimento e estime calorias/macros. Retorne JSON em PT-BR.` }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            foodName: { type: Type.STRING },
            calories: { type: Type.NUMBER },
            protein: { type: Type.NUMBER },
            carbs: { type: Type.NUMBER },
            fats: { type: Type.NUMBER },
            description: { type: Type.STRING }
          }
        }
      }
    });
    
    return JSON.parse(cleanJson(response.text || '{}'));
  } catch (error) {
    console.error("Food analysis error", error);
    throw error;
  }
};

export const analyzeFoodText = async (description: string) => {
  try {
    const prompt = `Analise nutricionalmente: "${description}". Estime calorias e macros. Retorne JSON em PT-BR.`;
    const response = await ai.models.generateContent({
      model: MODEL_FLASH,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            foodName: { type: Type.STRING, description: "Nome formatado do alimento" },
            calories: { type: Type.NUMBER },
            protein: { type: Type.NUMBER },
            carbs: { type: Type.NUMBER },
            fats: { type: Type.NUMBER }
          }
        }
      }
    });
    return JSON.parse(cleanJson(response.text || '{}'));
  } catch (error) {
    console.error("Text food analysis error", error);
    throw error;
  }
};

export const generateWorkoutPlan = async (user: UserProfile, location: 'gym' | 'home') => {
  const locationText = location === 'gym' ? "na ACADEMIA" : "em CASA";
  
  // 1. The AI Promise
  const aiPromise = (async () => {
    const prompt = `Crie treino (Split ABC) para ${user.age} anos, ${user.gender}, objetivo: ${user.goal}. Local: ${locationText}. Retorne JSON array 'days' com 'exercises'.`;

    const response = await ai.models.generateContent({
      model: MODEL_FLASH,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            splitName: { type: Type.STRING },
            days: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  focus: { type: Type.STRING },
                  caloriesEstimate: { type: Type.NUMBER },
                  exercises: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        sets: { type: Type.INTEGER },
                        reps: { type: Type.STRING },
                        tip: { type: Type.STRING }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });
    const result = JSON.parse(cleanJson(response.text || '{}'));
    // Validation: Ensure we have days. If not, throw to trigger fallback.
    if (!result.days || !Array.isArray(result.days) || result.days.length === 0) {
      throw new Error("AI returned incomplete workout plan");
    }
    return result;
  })();

  // 2. The Timeout Promise (12 seconds limit)
  const timeoutPromise = new Promise((_, reject) => 
    setTimeout(() => reject(new Error("Timeout")), 12000)
  );

  try {
    // Race them
    const result: any = await Promise.race([aiPromise, timeoutPromise]);
    return result;
  } catch (error) {
    console.warn("Workout AI timed out or failed, using fallback plan.", error);
    // Return the Fallback plan immediately so the user is never stuck
    return location === 'gym' ? FALLBACK_GYM : FALLBACK_HOME;
  }
};

export const generateDietPlan = async (user: UserProfile, prefs: DietPreferences) => {
  const prompt = `
    Crie um cardápio alimentar DETALHADO e estruturado em JSON para:
    ${user.gender}, ${user.age} anos, Meta: ${user.goal}.
    TDEE: ${user.tdee} kcal.
    Preferências: ${prefs.mealsPerDay} refeições/dia.
    Alergias/Restrições: ${prefs.allergies || 'Nenhuma'}.
    Orçamento: ${prefs.budget}.
    Horários: ${prefs.preferredTimes}.
    
    IMPORTANTE: 
    1. Crie "slots" (refeições) com ID único (ex: 'cafe', 'almoco').
    2. Defina o horário sugerido e a meta de calorias.
    3. No campo 'suggestions' (array de strings), NÃO dê dicas genéricas. LISTE O CARDÁPIO EXATO com quantidades em gramas ou unidades para aquela refeição.
    Exemplo de suggestions: ["2 Ovos cozidos", "1 Fatia de pão integral", "150g de mamão papaia"].
  `;

   const response = await ai.models.generateContent({
      model: MODEL_FLASH,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            totalCalories: { type: Type.NUMBER },
            analysis: { type: Type.STRING, description: "Resumo da estratégia nutricional FitMind." },
            macros: {
               type: Type.OBJECT,
               properties: {
                  p: { type: Type.NUMBER },
                  c: { type: Type.NUMBER },
                  f: { type: Type.NUMBER }
               }
            },
            slots: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING, description: "unique key like 'breakfast'" },
                  name: { type: Type.STRING, description: "Ex: Café da Manhã" },
                  time: { type: Type.STRING, description: "Ex: 08:00" },
                  targetCalories: { type: Type.NUMBER },
                  suggestions: { 
                    type: Type.ARRAY, 
                    items: { type: Type.STRING },
                    description: "Lista de alimentos com quantidades exatas (ex: '150g de Frango')"
                  }
                }
              }
            }
          }
        }
      }
    });
    return JSON.parse(cleanJson(response.text || '{}'));
};
